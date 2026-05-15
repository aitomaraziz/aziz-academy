require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const { initializeDatabase } = require('./database');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const classRoutes = require('./routes/classes');
const roomRoutes = require('./routes/virtualRooms');
const lessonRoutes = require('./routes/lessons');
const examRoutes = require('./routes/exams');
const attendanceRoutes = require('./routes/attendance');
const messageRoutes = require('./routes/messages');
const assignmentRoutes = require('./routes/assignments');
const paymentRoutes = require('./routes/payments');
const dashboardRoutes = require('./routes/dashboard');
const quranRoutes = require('./routes/quran');
const webrtcRoutes = require('./routes/webrtc');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

const uploadsDir = path.join(process.cwd(), 'uploads');
try { fs.mkdirSync(uploadsDir, { recursive: true }); } catch(e) {}
app.use('/uploads', express.static(uploadsDir));

// Serve built frontend in production
const frontendCandidates = [
  path.join(__dirname, '..', '..', 'frontend', 'build'),
  path.join(__dirname, 'frontend', 'build'),
  path.join(process.cwd(), 'frontend', 'build'),
  path.join(path.dirname(process.execPath), 'frontend', 'build'),
];
let frontendBuildPath = '';
for (const p of frontendCandidates) {
  if (fs.existsSync(p)) { frontendBuildPath = p; break; }
}
if (frontendBuildPath) {
  app.use(express.static(frontendBuildPath));
}

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/quran', quranRoutes);
app.use('/api/webrtc', webrtcRoutes);

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(frontendBuildPath, 'index.html'));
  }
});

const onlineUsers = new Map();

io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  socket.on('user-online', (userId) => {
    onlineUsers.set(userId, socket.id);
    io.emit('user-status', { userId, status: 'online' });
  });

  socket.on('join-room', (roomId, userId) => {
    socket.join(`room-${roomId}`);
    socket.to(`room-${roomId}`).emit('user-joined', { userId, socketId: socket.id });
  });

  socket.on('leave-room', (roomId, userId) => {
    socket.leave(`room-${roomId}`);
    socket.to(`room-${roomId}`).emit('user-left', { userId });
  });

  socket.on('signal', (data) => {
    socket.to(`room-${data.roomId}`).emit('signal', {
      userId: data.userId,
      signal: data.signal,
    });
  });

  socket.on('screen-share', (data) => {
    socket.to(`room-${data.roomId}`).emit('screen-share', {
      userId: data.userId,
      streamId: data.streamId,
    });
  });

  socket.on('stop-screen-share', (data) => {
    socket.to(`room-${data.roomId}`).emit('stop-screen-share', {
      userId: data.userId,
    });
  });

  socket.on('raise-hand', (data) => {
    socket.to(`room-${data.roomId}`).emit('hand-raised', {
      userId: data.userId,
      userName: data.userName,
    });
  });

  socket.on('lower-hand', (data) => {
    socket.to(`room-${data.roomId}`).emit('hand-lowered', {
      userId: data.userId,
    });
  });

  socket.on('mute-student', (data) => {
    const targetSocket = onlineUsers.get(data.targetUserId);
    if (targetSocket) {
      io.to(targetSocket).emit('force-mute');
    }
  });

  socket.on('send-message', (data) => {
    if (data.receiverId) {
      const targetSocket = onlineUsers.get(data.receiverId);
      if (targetSocket) {
        io.to(targetSocket).emit('new-message', data);
      }
    }
    if (data.roomId) {
      socket.to(`room-${data.roomId}`).emit('new-message', data);
    }
  });

  socket.on('whiteboard-update', (data) => {
    socket.to(`room-${data.roomId}`).emit('whiteboard-update', data);
  });

  socket.on('whiteboard-clear', (data) => {
    socket.to(`room-${data.roomId}`).emit('whiteboard-clear');
  });

  socket.on('recording-start', (data) => {
    socket.to(`room-${data.roomId}`).emit('recording-start', {
      userId: data.userId,
    });
  });

  socket.on('recording-stop', (data) => {
    socket.to(`room-${data.roomId}`).emit('recording-stop', {
      userId: data.userId,
    });
  });

  socket.on('typing', (data) => {
    if (data.receiverId) {
      const targetSocket = onlineUsers.get(data.receiverId);
      if (targetSocket) {
        io.to(targetSocket).emit('typing', { userId: data.userId });
      }
    }
  });

  socket.on('disconnect', () => {
    for (const [userId, socketId] of onlineUsers.entries()) {
      if (socketId === socket.id) {
        onlineUsers.delete(userId);
        io.emit('user-status', { userId, status: 'offline' });
        break;
      }
    }
    console.log('Client disconnected:', socket.id);
  });
});

initializeDatabase().then(() => {
  console.log('Database initialized');
}).catch(err => {
  console.error('Database initialization error:', err);
});

server.listen(PORT, () => {
  console.log(`Aziz Academy server running on port ${PORT}`);
});

module.exports = { app, server, io };
