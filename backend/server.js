require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const connectDB = require('./config/db');

connectDB();

const app = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  maxHttpBufferSize: 50 * 1024 * 1024,
});

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.get('/api/health', (req, res) => res.json({ status: 'OK', timestamp: new Date() }));

// In-memory room state: rooms[roomId] = Map<socketId, userInfo>
const rooms = {};

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('join-room', ({ roomId, userId, username }) => {
    socket.join(roomId);

    if (!rooms[roomId]) rooms[roomId] = new Map();
    const userInfo = { userId, username, socketId: socket.id };
    rooms[roomId].set(socket.id, userInfo);

    // Send existing users to the new joiner
    const existingUsers = [];
    rooms[roomId].forEach((user, sid) => {
      if (sid !== socket.id) existingUsers.push(user);
    });
    socket.emit('room-users', existingUsers);

    // Notify everyone else
    socket.to(roomId).emit('user-joined', userInfo);
    console.log(`${username} joined room ${roomId}. Total: ${rooms[roomId].size}`);

    const leaveRoom = () => {
      if (rooms[roomId]) {
        rooms[roomId].delete(socket.id);
        if (rooms[roomId].size === 0) delete rooms[roomId];
      }
      io.to(roomId).emit('user-left', { socketId: socket.id, userId });
      console.log(`${username} left room ${roomId}`);
    };

    socket.on('leave-room', leaveRoom);
    socket.once('disconnect', leaveRoom);
  });

  // WebRTC signaling
  socket.on('webrtc-offer', ({ to, offer, from, fromUsername }) => {
    io.to(to).emit('webrtc-offer', { from: socket.id, fromUsername, offer });
  });

  socket.on('webrtc-answer', ({ to, answer }) => {
    io.to(to).emit('webrtc-answer', { from: socket.id, answer });
  });

  socket.on('webrtc-ice-candidate', ({ to, candidate }) => {
    io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate });
  });

  // Whiteboard
  socket.on('whiteboard-draw', ({ roomId, drawData }) => {
    socket.to(roomId).emit('whiteboard-draw', { drawData });
  });

  socket.on('whiteboard-clear', ({ roomId }) => {
    socket.to(roomId).emit('whiteboard-clear');
  });

  socket.on('whiteboard-undo', ({ roomId, strokes }) => {
    socket.to(roomId).emit('whiteboard-undo', { strokes });
  });

  // Chat
  socket.on('chat-message', ({ roomId, message, username, userId }) => {
    const payload = {
      id: `${socket.id}-${Date.now()}`,
      userId,
      username,
      message,
      timestamp: new Date().toISOString(),
    };
    io.to(roomId).emit('chat-message', payload);
  });

  // File signaling (actual bytes travel via WebRTC DataChannel)
  socket.on('file-offer', ({ to, fileInfo }) => {
    io.to(to).emit('file-offer', { from: socket.id, fileInfo });
  });

  socket.on('file-accept', ({ to, accepted }) => {
    io.to(to).emit('file-accept', { from: socket.id, accepted });
  });

  socket.on('file-reject', ({ to }) => {
    io.to(to).emit('file-reject', { from: socket.id });
  });

  // Screen share notifications
  socket.on('screen-share-started', ({ roomId, userId }) => {
    socket.to(roomId).emit('screen-share-started', { socketId: socket.id, userId });
  });

  socket.on('screen-share-stopped', ({ roomId, userId }) => {
    socket.to(roomId).emit('screen-share-stopped', { socketId: socket.id, userId });
  });

  // Media toggle (mute/unmute notifications)
  socket.on('media-toggle', ({ roomId, kind, enabled }) => {
    socket.to(roomId).emit('media-toggle', { socketId: socket.id, kind, enabled });
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
