import { useEffect, useRef, useState } from 'react';

const VideoTile = ({ stream, username, isLocal, audioEnabled = true, videoEnabled = true, isScreenSharing = false, muted = false }) => {
  const videoRef = useRef(null);
  const [hasVideo, setHasVideo] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (stream) {
      video.srcObject = stream;
      const videoTrack = stream.getVideoTracks()[0];
      setHasVideo(!!videoTrack && videoTrack.enabled);
    } else {
      video.srcObject = null;
      setHasVideo(false);
    }
  }, [stream]);

  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      setHasVideo(!!videoTrack && videoEnabled);
    }
  }, [videoEnabled, stream]);

  return (
    <div className={`video-tile ${isLocal ? 'is-local' : ''} ${isScreenSharing ? 'is-screen-share' : ''}`}>
      {isLocal && isScreenSharing && !showPreview ? (
        <div className="video-tile-avatar" style={{ background: 'rgba(6,182,212,0.1)' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🖥️</div>
          <span style={{ color: 'var(--accent)', fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>You are sharing your screen</span>
          <button 
            onClick={() => setShowPreview(true)}
            style={{ padding: '8px 16px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)', cursor: 'pointer', zIndex: 10 }}
          >
            Preview Screen (May cause infinity mirror)
          </button>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={muted || isLocal}
            style={{ display: hasVideo && videoEnabled ? 'block' : 'none' }}
          />

          {isLocal && isScreenSharing && showPreview && (
            <button 
              onClick={() => setShowPreview(false)}
              style={{ position: 'absolute', top: 16, right: 16, padding: '6px 12px', background: 'rgba(0,0,0,0.6)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text-primary)', cursor: 'pointer', zIndex: 10, fontSize: '0.8rem' }}
            >
              Hide Preview
            </button>
          )}

          {(!hasVideo || !videoEnabled) && (
        <div className="video-tile-avatar">
          <div className="video-tile-avatar-circle">
            {username?.[0]?.toUpperCase() || '?'}
          </div>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{username}</span>
        </div>
      )}
        </>
      )}

      <div className="video-tile-info">
        <span className="video-tile-name">
          {username} {isLocal && !isScreenSharing && '(You)'}
        </span>
        <div className="video-tile-indicators">
          {!audioEnabled && (
            <div className="media-indicator muted" title="Muted">🔇</div>
          )}
          {!videoEnabled && !isScreenSharing && (
            <div className="media-indicator" title="Camera off">📷</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoTile;
