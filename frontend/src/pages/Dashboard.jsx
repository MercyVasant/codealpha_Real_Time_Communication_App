import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import api from '../api';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [modal, setModal] = useState(null); // 'create' | 'join'
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/rooms', { name: roomName });
      navigate(`/room/${data.roomId}`, { state: { roomName: data.name } });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create room.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const code = joinCode.trim().toUpperCase();
    try {
      const { data } = await api.get(`/rooms/${code}`);
      navigate(`/room/${data.roomId}`, { state: { roomName: data.name } });
    } catch (err) {
      setError(err.response?.data?.message || 'Room not found.');
    } finally {
      setLoading(false);
    }
  };

  const closeModal = () => {
    setModal(null);
    setError('');
    setRoomName('');
    setJoinCode('');
  };

  return (
    <>
      <Navbar />
      <main className="dashboard-page">
        <div className="container">
          <div className="dashboard-hero">
            <h1>
              Hello, <span className="gradient-text">{user?.username}</span> 👋
            </h1>
            <p>Start a new meeting or join an existing one with a room code.</p>

            <div className="dashboard-actions">
              <div
                id="create-room-card"
                className="action-card glass-card"
                onClick={() => setModal('create')}
              >
                <div className="action-card-icon">🎥</div>
                <h3>New Meeting</h3>
                <p>Start an instant video call and invite others</p>
              </div>

              <div
                id="join-room-card"
                className="action-card glass-card"
                onClick={() => setModal('join')}
              >
                <div className="action-card-icon" style={{ background: 'linear-gradient(135deg, #06b6d4, #7c3aed)' }}>
                  🔗
                </div>
                <h3>Join Meeting</h3>
                <p>Enter a room code to join an existing call</p>
              </div>
            </div>

            {/* Feature highlights */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, maxWidth: 700, margin: '0 auto' }}>
              {[
                { icon: '📹', label: 'HD Video', desc: 'WebRTC P2P' },
                { icon: '🖥️', label: 'Screen Share', desc: 'Share your display' },
                { icon: '✏️', label: 'Whiteboard', desc: 'Real-time canvas' },
                { icon: '📁', label: 'File Share', desc: 'P2P encrypted' },
                { icon: '💬', label: 'Live Chat', desc: 'In-room messaging' },
                { icon: '🔒', label: 'Secure', desc: 'JWT + WebRTC DTLS' },
              ].map((f) => (
                <div key={f.label} className="glass-card" style={{ padding: '14px', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.5rem', marginBottom: 4 }}>{f.icon}</div>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{f.label}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{f.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Create Room Modal */}
      {modal === 'create' && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal glass-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>🎥 New Meeting</h2>
              <button className="btn btn-ghost btn-icon" onClick={closeModal} id="close-create-modal">✕</button>
            </div>

            {error && <div className="error-message" style={{ marginBottom: 16 }}>⚠️ {error}</div>}

            <form onSubmit={handleCreate} id="create-room-form">
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" htmlFor="room-name-input">Meeting name</label>
                <input
                  id="room-name-input"
                  className="form-input"
                  type="text"
                  placeholder="e.g. Weekly Standup"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  required
                  maxLength={50}
                  autoFocus
                />
              </div>
              <button
                id="create-room-submit"
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={loading}
                style={{ width: '100%' }}
              >
                {loading ? '⟳ Creating…' : '🚀 Start Meeting'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Join Room Modal */}
      {modal === 'join' && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal glass-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>🔗 Join Meeting</h2>
              <button className="btn btn-ghost btn-icon" onClick={closeModal} id="close-join-modal">✕</button>
            </div>

            {error && <div className="error-message" style={{ marginBottom: 16 }}>⚠️ {error}</div>}

            <form onSubmit={handleJoin} id="join-room-form">
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" htmlFor="join-code-input">Room code</label>
                <input
                  id="join-code-input"
                  className="form-input"
                  type="text"
                  placeholder="e.g. A1B2C3D4"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  required
                  maxLength={8}
                  style={{ letterSpacing: '0.15em', textTransform: 'uppercase', fontFamily: 'monospace', fontSize: '1.1rem' }}
                  autoFocus
                />
              </div>
              <button
                id="join-room-submit"
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={loading}
                style={{ width: '100%' }}
              >
                {loading ? '⟳ Joining…' : '➤ Join Meeting'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Dashboard;
