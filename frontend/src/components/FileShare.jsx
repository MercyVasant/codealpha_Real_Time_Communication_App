import { useState, useCallback, useRef } from 'react';

const ICONS = {
  image: '🖼️', video: '🎬', audio: '🎵', pdf: '📄',
  zip: '📦', text: '📝', default: '📁',
};

const getIcon = (type = '') => {
  if (type.startsWith('image/')) return ICONS.image;
  if (type.startsWith('video/')) return ICONS.video;
  if (type.startsWith('audio/')) return ICONS.audio;
  if (type === 'application/pdf') return ICONS.pdf;
  if (type.includes('zip') || type.includes('compressed')) return ICONS.zip;
  if (type.startsWith('text/')) return ICONS.text;
  return ICONS.default;
};

const formatSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MAX_SIZE = 50 * 1024 * 1024; // 50MB

const FileShare = ({ onSendFile, peers }) => {
  const [dragging, setDragging] = useState(false);
  const [sentFiles, setSentFiles] = useState([]);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const hasPeers = Object.keys(peers).length > 0;

  const handleFile = useCallback(async (file) => {
    setError('');
    if (file.size > MAX_SIZE) {
      setError(`File too large. Max 50MB. (${formatSize(file.size)})`);
      return;
    }

    const entry = { id: Date.now(), name: file.name, size: file.size, type: file.type, status: 'sending' };
    setSentFiles((prev) => [entry, ...prev]);

    try {
      await onSendFile(file);
      setSentFiles((prev) =>
        prev.map((f) => (f.id === entry.id ? { ...f, status: 'sent' } : f))
      );
    } catch (err) {
      setSentFiles((prev) =>
        prev.map((f) => (f.id === entry.id ? { ...f, status: 'error' } : f))
      );
    }
  }, [onSendFile]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onInputChange = (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  return (
    <div className="file-share-panel">
      {!hasPeers && (
        <div className="error-message">
          ℹ️ Waiting for participants to join before sharing files.
        </div>
      )}

      {error && <div className="error-message">⚠️ {error}</div>}

      <div
        id="file-drop-zone"
        className={`file-drop-zone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => hasPeers && inputRef.current?.click()}
        style={{ opacity: hasPeers ? 1 : 0.5, cursor: hasPeers ? 'pointer' : 'not-allowed' }}
      >
        <div className="file-drop-icon">{dragging ? '📂' : '📤'}</div>
        <div className="file-drop-text">
          {dragging ? 'Drop to send!' : 'Click or drag & drop a file'}
        </div>
        <div className="file-drop-hint">Max 50MB • Transfers via P2P (encrypted)</div>
        <input ref={inputRef} type="file" hidden onChange={onInputChange} id="file-input" />
      </div>

      {sentFiles.length > 0 && (
        <div>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: 8 }}>Sent Files</p>
          <div className="file-list">
            {sentFiles.map((f) => (
              <div key={f.id} className="file-item">
                <div className="file-item-icon">{getIcon(f.type)}</div>
                <div className="file-item-info">
                  <div className="file-item-name">{f.name}</div>
                  <div className="file-item-size">{formatSize(f.size)}</div>
                  <div className="progress-bar">
                    <div
                      className="progress-bar-fill"
                      style={{ width: f.status === 'sent' ? '100%' : f.status === 'error' ? '100%' : '60%',
                        background: f.status === 'error' ? 'var(--danger)' : undefined }}
                    />
                  </div>
                </div>
                <span style={{ fontSize: '0.75rem', color: f.status === 'sent' ? 'var(--success)' : f.status === 'error' ? 'var(--danger)' : 'var(--text-muted)' }}>
                  {f.status === 'sent' ? '✓ Sent' : f.status === 'error' ? '✗ Failed' : '⟳ Sending…'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: 8 }}>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
          🔒 Files are transferred directly peer-to-peer via WebRTC DataChannels and never stored on the server.
        </p>
      </div>
    </div>
  );
};

export default FileShare;
