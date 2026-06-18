import { useState, useEffect, useRef, useCallback } from 'react';

const Chat = ({ socket, roomId, user }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!socket) return;

    const onMessage = (payload) => {
      setMessages((prev) => [...prev, payload]);
    };

    socket.on('chat-message', onMessage);
    return () => socket.off('chat-message', onMessage);
  }, [socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = useCallback((e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !socket) return;

    socket.emit('chat-message', {
      roomId,
      message: text,
      username: user?.username,
      userId: user?._id,
    });
    setInput('');
  }, [input, socket, roomId, user]);

  const formatTime = (iso) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 0 }}>
      <div className="chat-messages" style={{ flex: 1, overflow: 'auto', paddingBottom: 8 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 24 }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>💬</div>
            No messages yet. Say hello!
          </div>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`chat-message ${msg.userId === user?._id ? 'own' : ''}`}
          >
            <div className="chat-message-header">
              <span className="chat-username">{msg.username}</span>
              <span className="chat-time">{formatTime(msg.timestamp)}</span>
            </div>
            <div className="chat-text">{msg.message}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={sendMessage} className="chat-input-area">
        <input
          id="chat-input"
          className="chat-input"
          type="text"
          placeholder="Type a message…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          autoComplete="off"
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!input.trim()}
          id="chat-send-btn"
        >
          ➤
        </button>
      </form>
    </div>
  );
};

export default Chat;
