import { useEffect, useRef, useState, useCallback } from 'react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

/**
 * useWebRTC
 * Manages a mesh of RTCPeerConnections for multi-user video calling.
 *
 * @param {object} socket - Socket.io instance
 * @param {string} roomId
 * @param {object} user   - { _id, username }
 */
export const useWebRTC = (socket, roomId, user) => {
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peersRef = useRef({}); // { socketId: RTCPeerConnection }
  const dataChannelsRef = useRef({}); // { socketId: RTCDataChannel }

  const [localStream, setLocalStream] = useState(null);
  const [peers, setPeers] = useState({}); // { socketId: { stream, username, audioEnabled, videoEnabled } }
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState(null);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const updatePeers = useCallback(() => {
    setPeers((prev) => ({ ...prev }));
  }, []);

  const createPeerConnection = useCallback(
    (targetSocketId, targetUsername, initiator) => {
      const pc = new RTCPeerConnection(ICE_SERVERS);

      peersRef.current[targetSocketId] = pc;
      if (!peers[targetSocketId]) {
        setPeers((prev) => ({
          ...prev,
          [targetSocketId]: { stream: null, username: targetUsername, audioEnabled: true, videoEnabled: true },
        }));
      }

      // Add local tracks
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          if (track.kind === 'video' && screenStreamRef.current) {
            const screenTrack = screenStreamRef.current.getVideoTracks()[0];
            if (screenTrack) {
              pc.addTrack(screenTrack, localStreamRef.current);
              return;
            }
          }
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('webrtc-ice-candidate', { to: targetSocketId, candidate: event.candidate });
        }
      };

      // Remote stream
      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        setPeers((prev) => ({
          ...prev,
          [targetSocketId]: { ...prev[targetSocketId], stream: remoteStream, username: targetUsername },
        }));
      };

      // DataChannel for file transfer
      if (initiator) {
        const dc = pc.createDataChannel('fileTransfer', { ordered: true });
        dataChannelsRef.current[targetSocketId] = dc;
        setupDataChannel(dc, targetSocketId);
      } else {
        pc.ondatachannel = (event) => {
          dataChannelsRef.current[targetSocketId] = event.channel;
          setupDataChannel(event.channel, targetSocketId);
        };
      }

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          console.warn(`Peer ${targetSocketId} connection ${pc.connectionState}`);
        }
      };

      return pc;
    },
    [socket, peers]
  );

  // File transfer state tracking
  const fileReceiveBuffers = useRef({}); // { socketId: { buffer, meta } }
  const fileReceiveCallbacks = useRef({}); // { socketId: (blob, name) => void }

  const setupDataChannel = useCallback((dc, fromSocketId) => {
    dc.binaryType = 'arraybuffer';

    dc.onmessage = (event) => {
      const data = event.data;

      if (typeof data === 'string') {
        const msg = JSON.parse(data);
        if (msg.type === 'file-start') {
          fileReceiveBuffers.current[fromSocketId] = { chunks: [], meta: msg };
        } else if (msg.type === 'file-end') {
          const { chunks, meta } = fileReceiveBuffers.current[fromSocketId] || {};
          if (!chunks) return;
          const blob = new Blob(chunks, { type: meta.fileType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = meta.fileName;
          a.click();
          URL.revokeObjectURL(url);
          delete fileReceiveBuffers.current[fromSocketId];
        }
      } else {
        // Binary chunk
        if (fileReceiveBuffers.current[fromSocketId]) {
          fileReceiveBuffers.current[fromSocketId].chunks.push(data);
        }
      }
    };
  }, []);

  // ── Send file over data channel ───────────────────────────────────────────
  const sendFile = useCallback(async (file, targetSocketId) => {
    const dc = dataChannelsRef.current[targetSocketId];
    if (!dc || dc.readyState !== 'open') {
      console.warn('DataChannel not open for', targetSocketId);
      return;
    }

    const CHUNK_SIZE = 64 * 1024; // 64KB chunks
    dc.send(JSON.stringify({ type: 'file-start', fileName: file.name, fileType: file.type, fileSize: file.size }));

    const buffer = await file.arrayBuffer();
    let offset = 0;
    while (offset < buffer.byteLength) {
      const chunk = buffer.slice(offset, offset + CHUNK_SIZE);
      dc.send(chunk);
      offset += CHUNK_SIZE;
      // Small yield to avoid blocking
      await new Promise((r) => setTimeout(r, 0));
    }

    dc.send(JSON.stringify({ type: 'file-end' }));
  }, []);

  // Broadcast file to all peers
  const broadcastFile = useCallback(async (file) => {
    const jobs = Object.keys(dataChannelsRef.current).map((sid) => sendFile(file, sid));
    await Promise.all(jobs);
  }, [sendFile]);

  // ── Get local media ───────────────────────────────────────────────────────
  const startLocalStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      console.error('getUserMedia failed:', err);
      // Try audio-only
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
        localStreamRef.current = audioStream;
        setLocalStream(audioStream);
        return audioStream;
      } catch {
        setLocalStream(null);
        return null;
      }
    }
  }, []);

  // ── Toggle audio ──────────────────────────────────────────────────────────
  const toggleAudio = useCallback(() => {
    if (!localStreamRef.current) return;
    const audioTrack = localStreamRef.current.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setAudioEnabled(audioTrack.enabled);
      socket?.emit('media-toggle', { roomId, kind: 'audio', enabled: audioTrack.enabled });
    }
  }, [socket, roomId]);

  // ── Toggle video ──────────────────────────────────────────────────────────
  const toggleVideo = useCallback(() => {
    if (!localStreamRef.current) return;
    const videoTrack = localStreamRef.current.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setVideoEnabled(videoTrack.enabled);
      socket?.emit('media-toggle', { roomId, kind: 'video', enabled: videoTrack.enabled });
    }
  }, [socket, roomId]);

  // ── Screen share ──────────────────────────────────────────────────────────
  const toggleScreenShare = useCallback(async () => {
    if (screenSharing) {
      // Stop screen share, revert to camera
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      setScreenStream(null);

      const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
      if (cameraTrack) {
        Object.values(peersRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          sender?.replaceTrack(cameraTrack);
        });
      }
      socket?.emit('screen-share-stopped', { roomId, userId: user?._id });
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        screenStreamRef.current = screenStream;
        setScreenStream(screenStream);
        const screenTrack = screenStream.getVideoTracks()[0];

        Object.values(peersRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          sender?.replaceTrack(screenTrack);
        });

        setScreenSharing(true);
        socket?.emit('screen-share-started', { roomId, userId: user?._id });

        screenTrack.onended = () => {
          setScreenSharing(false);
          setScreenStream(null);
          const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
          if (cameraTrack) {
            Object.values(peersRef.current).forEach((pc) => {
              const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
              sender?.replaceTrack(cameraTrack);
            });
          }
          socket?.emit('screen-share-stopped', { roomId, userId: user?._id });
        };
      } catch (err) {
        console.error('Screen share failed:', err);
      }
    }
  }, [screenSharing, socket, roomId, user]);

  // ── Socket event handlers ─────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !roomId || !user) return;

    // When we first join, server sends list of existing users
    const onRoomUsers = async (users) => {
      for (const u of users) {
        const pc = createPeerConnection(u.socketId, u.username, true);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc-offer', {
            to: u.socketId,
            offer,
            from: socket.id,
            fromUsername: user.username,
          });
        } catch (err) {
          console.error('Create offer failed:', err);
        }
      }
    };

    // A new user joined after us — they will send us an offer
    const onUserJoined = ({ userId, username, socketId }) => {
      if (!peersRef.current[socketId]) {
        createPeerConnection(socketId, username, false);
      }
    };

    const onOffer = async ({ from, fromUsername, offer }) => {
      let pc = peersRef.current[from];
      if (!pc) pc = createPeerConnection(from, fromUsername, false);

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', { to: from, answer });
      } catch (err) {
        console.error('Handle offer failed:', err);
      }
    };

    const onAnswer = async ({ from, answer }) => {
      const pc = peersRef.current[from];
      if (pc && pc.signalingState !== 'stable') {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (err) {
          console.error('Handle answer failed:', err);
        }
      }
    };

    const onIceCandidate = async ({ from, candidate }) => {
      const pc = peersRef.current[from];
      if (pc && candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error('Add ICE candidate failed:', err);
        }
      }
    };

    const onUserLeft = ({ socketId }) => {
      if (peersRef.current[socketId]) {
        peersRef.current[socketId].close();
        delete peersRef.current[socketId];
        delete dataChannelsRef.current[socketId];
      }
      setPeers((prev) => {
        const updated = { ...prev };
        delete updated[socketId];
        return updated;
      });
    };

    const onMediaToggle = ({ socketId, kind, enabled }) => {
      setPeers((prev) => ({
        ...prev,
        [socketId]: {
          ...prev[socketId],
          [kind === 'audio' ? 'audioEnabled' : 'videoEnabled']: enabled,
        },
      }));
    };

    const onScreenShareStarted = ({ socketId }) => {
      setPeers((prev) => ({
        ...prev,
        [socketId]: { ...prev[socketId], isScreenSharing: true },
      }));
    };

    const onScreenShareStopped = ({ socketId }) => {
      setPeers((prev) => ({
        ...prev,
        [socketId]: { ...prev[socketId], isScreenSharing: false },
      }));
    };

    socket.on('room-users', onRoomUsers);
    socket.on('user-joined', onUserJoined);
    socket.on('webrtc-offer', onOffer);
    socket.on('webrtc-answer', onAnswer);
    socket.on('webrtc-ice-candidate', onIceCandidate);
    socket.on('user-left', onUserLeft);
    socket.on('media-toggle', onMediaToggle);
    socket.on('screen-share-started', onScreenShareStarted);
    socket.on('screen-share-stopped', onScreenShareStopped);

    return () => {
      socket.off('room-users', onRoomUsers);
      socket.off('user-joined', onUserJoined);
      socket.off('webrtc-offer', onOffer);
      socket.off('webrtc-answer', onAnswer);
      socket.off('webrtc-ice-candidate', onIceCandidate);
      socket.off('user-left', onUserLeft);
      socket.off('media-toggle', onMediaToggle);
      socket.off('screen-share-started', onScreenShareStarted);
      socket.off('screen-share-stopped', onScreenShareStopped);
    };
  }, [socket, roomId, user, createPeerConnection]);

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  const cleanup = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    Object.values(peersRef.current).forEach((pc) => pc.close());
    peersRef.current = {};
    dataChannelsRef.current = {};
    localStreamRef.current = null;
    setLocalStream(null);
    setPeers({});
  }, []);

  return {
    localStream,
    screenStream,
    peers,
    audioEnabled,
    videoEnabled,
    screenSharing,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    startLocalStream,
    broadcastFile,
    cleanup,
  };
};
