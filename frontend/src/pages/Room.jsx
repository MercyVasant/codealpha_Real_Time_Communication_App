import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useWebRTC } from '../hooks/useWebRTC';
import VideoGrid from '../components/VideoGrid';
import Controls from '../components/Controls';
import Chat from '../components/Chat';
import Whiteboard from '../components/Whiteboard';
import FileShare from '../components/FileShare';

const Room = () => {
  const { roomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();

  const roomName = location.state?.roomName || `Room ${roomId}`;
  const [activeTab, setActiveTab] = useState(null); // null = no sidebar
  const [participants, setParticipants] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [joined, setJoined] = useState(false);
  const joinedRef = useRef(false);

  // ── WebRTC ────────────────────────────────────────────────────────────────
  const {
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
  } = useWebRTC(socket, roomId, user);

  // ── Toast helper ──────────────────────────────────────────────────────────
  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  // ── Initialize ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !user || joinedRef.current) return;

    const init = async () => {
      joinedRef.current = true;

      // Start local media
      await startLocalStream();

      // Join the socket room
      socket.emit('join-room', { roomId, userId: user._id, username: user.username });
      setJoined(true);

      // Self entry in participants list
      setParticipants([{ socketId: socket.id, userId: user._id, username: user.username, isLocal: true }]);
    };

    init();

    return () => {
      if (joinedRef.current) {
        socket.emit('leave-room', { roomId, userId: user._id, username: user.username });
        cleanup();
        joinedRef.current = false;
      }
    };
  }, [socket, user, roomId, startLocalStream, cleanup]);

  // ── Participant tracking ──────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const onRoomUsers = (users) => {
      setParticipants((prev) => {
        const remote = users.map((u) => ({ ...u, isLocal: false }));
        const local = prev.filter((p) => p.isLocal);
        return [...local, ...remote];
      });
    };

    const onUserJoined = ({ userId, username, socketId }) => {
      setParticipants((prev) => {
        if (prev.some((p) => p.socketId === socketId)) return prev;
        return [...prev, { socketId, userId, username, isLocal: false }];
      });
      addToast(`${username} joined the call`, 'info');
    };

    const onUserLeft = ({ socketId, userId }) => {
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      addToast(`A participant left`, 'info');
    };

    const onScreenShareStarted = ({ socketId }) => {
      addToast('Screen sharing started', 'info');
    };

    const onScreenShareStopped = ({ socketId }) => {
      addToast('Screen sharing stopped', 'info');
    };

    socket.on('room-users', onRoomUsers);
    socket.on('user-joined', onUserJoined);
    socket.on('user-left', onUserLeft);
    socket.on('screen-share-started', onScreenShareStarted);
    socket.on('screen-share-stopped', onScreenShareStopped);

    return () => {
      socket.off('room-users', onRoomUsers);
      socket.off('user-joined', onUserJoined);
      socket.off('user-left', onUserLeft);
      socket.off('screen-share-started', onScreenShareStarted);
      socket.off('screen-share-stopped', onScreenShareStopped);
    };
  }, [socket, addToast]);

  // ── Leave ─────────────────────────────────────────────────────────────────
  const handleLeave = useCallback(() => {
    socket?.emit('leave-room', { roomId, userId: user?._id, username: user?.username });
    cleanup();
    joinedRef.current = false;
  }, [socket, roomId, user, cleanup]);

  // ── Copy room ID ──────────────────────────────────────────────────────────
  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId).then(() => addToast('Room code copied!', 'success'));
  };

  const peerCount = Object.keys(peers).length;

  return (
    <div className="room-page">
      {/* Header */}
      <div className="room-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="room-name">{roomName}</span>
          <button
            className="room-id-badge"
            onClick={copyRoomId}
            id="copy-room-id"
            style={{ cursor: 'pointer', background: 'rgba(6,182,212,0.1)', border: '1px solid rgba(6,182,212,0.3)' }}
            title="Click to copy room code"
          >
            {roomId} 📋
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: joined ? 'var(--success)' : 'var(--warning)',
            boxShadow: joined ? '0 0 8px var(--success)' : undefined,
          }} />
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
            {participants.length} participant{participants.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="room-body">
        {/* Main content area */}
        <div className="room-main">
          {activeTab === 'whiteboard' ? (
            <div style={{ flex: 1, padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
              <Whiteboard socket={socket} roomId={roomId} />
            </div>
          ) : (
            <VideoGrid
              localStream={localStream}
              screenStream={screenStream}
              localUser={user}
              peers={peers}
              audioEnabled={audioEnabled}
              videoEnabled={videoEnabled}
              screenSharing={screenSharing}
            />
          )}

          <Controls
            audioEnabled={audioEnabled}
            videoEnabled={videoEnabled}
            screenSharing={screenSharing}
            onToggleAudio={toggleAudio}
            onToggleVideo={toggleVideo}
            onToggleScreen={toggleScreenShare}
            onLeave={handleLeave}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />
        </div>

        {/* Sidebar — shows for chat, files, participants (not whiteboard) */}
        {activeTab && activeTab !== 'whiteboard' && (
          <div className="room-sidebar">
            <div className="sidebar-tabs">
              {['chat', 'files', 'participants'].map((tab) => (
                <button
                  key={tab}
                  id={`tab-${tab}`}
                  className={`sidebar-tab ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {{ chat: '💬 Chat', files: '📁 Files', participants: '👥 People' }[tab]}
                </button>
              ))}
            </div>

            <div className="sidebar-content" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              {activeTab === 'chat' && (
                <Chat socket={socket} roomId={roomId} user={user} />
              )}

              {activeTab === 'files' && (
                <FileShare onSendFile={broadcastFile} peers={peers} />
              )}

              {activeTab === 'participants' && (
                <div className="participant-list">
                  {participants.map((p) => (
                    <div key={p.socketId} className="participant-item">
                      <div className="participant-avatar">{p.username?.[0]?.toUpperCase()}</div>
                      <span className="participant-name">{p.username}</span>
                      {p.isLocal && <span className="participant-you">You</span>}
                    </div>
                  ))}
                  {participants.length === 0 && (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textAlign: 'center', marginTop: 24 }}>
                      No participants yet
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toast notifications */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {{ info: 'ℹ️', success: '✅', error: '❌' }[t.type]} {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Room;
