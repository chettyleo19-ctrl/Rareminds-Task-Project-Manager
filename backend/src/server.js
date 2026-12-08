require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const app = require('./app');
const { connectDB } = require('./config/db');
const { getJwtSecret } = require('./middleware/auth');
const { setSocketIO } = require('./services/activityService');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  console.log('MongoDB connected successfully');

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next();
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      socket.userId = decoded.sub;
    } catch (err) {
      // Allow unauthenticated fallback without user room
    }
    return next();
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
    socket.on('disconnect', () => {});
  });

  setSocketIO(io);

  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Swagger Docs available at http://localhost:${PORT}/api-docs`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
