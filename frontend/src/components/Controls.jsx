import { useNavigate } from 'react-router-dom';

const Controls = ({
  audioEnabled,
  videoEnabled,
  screenSharing,
  onToggleAudio,
  onToggleVideo,
  onToggleScreen,
  onLeave,
  activeTab,
  onTabChange,
}) => {
  const navigate = useNavigate();

  const handleLeave = () => {
    onLeave();
    navigate('/dashboard');
  };

  return (
    <div className="controls-bar">
      {/* Mic */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-mic"
          className={`control-btn ${audioEnabled ? '' : 'active'}`}
          onClick={onToggleAudio}
          title={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
        >
          {audioEnabled ? '🎤' : '🔇'}
        </button>
        <span className="control-btn-label">{audioEnabled ? 'Mute' : 'Unmute'}</span>
      </div>

      {/* Camera */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-cam"
          className={`control-btn ${videoEnabled ? '' : 'active'}`}
          onClick={onToggleVideo}
          title={videoEnabled ? 'Stop camera' : 'Start camera'}
        >
          {videoEnabled ? '📹' : '🚫'}
        </button>
        <span className="control-btn-label">{videoEnabled ? 'Cam Off' : 'Cam On'}</span>
      </div>

      {/* Screen share */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-screen"
          className={`control-btn ${screenSharing ? 'screen-active' : ''}`}
          onClick={onToggleScreen}
          title={screenSharing ? 'Stop screen share' : 'Share screen'}
        >
          🖥️
        </button>
        <span className="control-btn-label">{screenSharing ? 'Stop Share' : 'Share'}</span>
      </div>

      {/* Chat */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-chat"
          className={`control-btn ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => onTabChange(activeTab === 'chat' ? null : 'chat')}
          title="Chat"
        >
          💬
        </button>
        <span className="control-btn-label">Chat</span>
      </div>

      {/* Whiteboard */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-board"
          className={`control-btn ${activeTab === 'whiteboard' ? 'active' : ''}`}
          onClick={() => onTabChange(activeTab === 'whiteboard' ? null : 'whiteboard')}
          title="Whiteboard"
        >
          ✏️
        </button>
        <span className="control-btn-label">Board</span>
      </div>

      {/* Files */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-files"
          className={`control-btn ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => onTabChange(activeTab === 'files' ? null : 'files')}
          title="File sharing"
        >
          📎
        </button>
        <span className="control-btn-label">Files</span>
      </div>

      {/* Participants */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-people"
          className={`control-btn ${activeTab === 'participants' ? 'active' : ''}`}
          onClick={() => onTabChange(activeTab === 'participants' ? null : 'participants')}
          title="Participants"
        >
          👥
        </button>
        <span className="control-btn-label">People</span>
      </div>

      {/* Leave */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          id="ctrl-leave"
          className="control-btn danger"
          onClick={handleLeave}
          title="Leave call"
        >
          📵
        </button>
        <span className="control-btn-label">Leave</span>
      </div>
    </div>
  );
};

export default Controls;
