const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/society', require('./routes/society'));
app.use('/api/visitors', require('./routes/visitors'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/notifications', require('./routes/notifications'));

app.get('/health', (req, res) => {
  res.json({ status: 'GateGuard API is running', timestamp: new Date() });
});

app.get('/api/ping', (req, res) => {
  res.json({ status: 'ok', server: 'gateguard' });
});

const connectedUsers = new Map();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('register', ({ userId, role, societyCode, flatNumber }) => {
    connectedUsers.set(socket.id, { userId, role, societyCode, flatNumber });
    socket.join(societyCode);

    if (role === 'member' && flatNumber) {
      socket.join(`${societyCode}_${flatNumber}`);
    }
    if (role === 'guard') {
      socket.join(`${societyCode}_guards`);
    }
    console.log(`${role} ${userId} joined society ${societyCode}`);
  });

  socket.on('visitor_request', async (data) => {
    const { visitorId, flatNumber, societyCode, visitorName, purpose, guardName } = data;

    io.to(`${societyCode}_${flatNumber}`).emit('incoming_visitor', {
      visitorId,
      visitorName,
      purpose,
      guardName,
      flatNumber,
      timestamp: new Date(),
    });

    console.log(`Visitor request: ${visitorName} -> ${flatNumber} in ${societyCode}`);
  });

  socket.on('visitor_response', async (data) => {
    const { visitorId, decision, societyCode, residentName, flatNumber } = data;

    io.to(`${societyCode}_guards`).emit('visitor_decision', {
      visitorId,
      decision,
      residentName,
      flatNumber,
      timestamp: new Date(),
    });

    console.log(`Visitor ${visitorId} ${decision} by resident of ${flatNumber}`);
  });

  socket.on('disconnect', () => {
    connectedUsers.delete(socket.id);
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

app.set('io', io);

require('./config/firebase');
require('./services/retentionJob').startRetentionJob();

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    server.listen(process.env.PORT || 5000, () => {
      console.log(`🚀 GateGuard server running on port ${process.env.PORT || 5000}`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });
