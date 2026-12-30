require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');

const { connectDB, getDbStatus, closeDB } = require('./config/db');
const { getJwtSecret } = require('./config/jwt');
const { initFirebase } = require('./config/firebase');
const { isCloudinaryConfigured } = require('./services/storageService');
const { generalLimiter } = require('./middlewares/rateLimiter');
const initSocketHandlers = require('./sockets/socketHandler');

// Fail fast in production if JWT_SECRET is missing or too weak
getJwtSecret();

// Route imports
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const marketplaceRoutes = require('./routes/marketplaceRoutes');
const skillsRoutes = require('./routes/skillsRoutes');
const studyGroupRoutes = require('./routes/studyGroupRoutes');
const exchangeRoutes = require('./routes/exchangeRoutes');
const ratingRoutes = require('./routes/ratingRoutes');
const chatRoutes = require('./routes/chatRoutes');

const isProd = process.env.NODE_ENV === 'production';

// Comma-separated CORS origin allowlist for production
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOriginCheck = (origin, callback) => {
  // Allow non-browser requests (health checks, server-to-server, curl)
  if (!origin) return callback(null, true);
  if (!isProd) return callback(null, true);
  const normalized = origin.replace(/\/$/, '');
  if (allowedOrigins.includes(normalized)) return callback(null, true);
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
};

// ── Initialize ─────────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

// Enable trust proxy for Next.js / reverse proxy rewrites
app.set('trust proxy', 1);

// Connect to MongoDB (fails fast in production; dev fallback when unconfigured)
connectDB();

// Initialize Firebase Admin SDK (skipped when MOCK_AUTH=true)
initFirebase();

// ── Socket.io Setup ─────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: isProd ? allowedOrigins : '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
initSocketHandlers(io);

// ── Security Middleware ─────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: corsOriginCheck,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ── Body Parsing ────────────────────────────────────────────────────────────
const jsonLimit = process.env.JSON_BODY_LIMIT || (isCloudinaryConfigured() ? '2mb' : '10mb');
app.use(express.json({ limit: jsonLimit }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// ── Rate Limiting ───────────────────────────────────────────────────────────
app.use('/api', generalLimiter);

// ── Health & Overview Check ─────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  const database = getDbStatus();
  const isHealthy = !isProd || database === 'connected';
  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    service: 'CampusConnect API',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    database,
    imageStorage: isCloudinaryConfigured() ? 'cloudinary' : 'dev-inline',
    timestamp: new Date().toISOString(),
    realtime: 'Socket.io active',
  });
});

// ── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/marketplace', marketplaceRoutes);
app.use('/api/v1/skills', skillsRoutes);
app.use('/api/v1/study-groups', studyGroupRoutes);
app.use('/api/v1/exchange', exchangeRoutes);
app.use('/api/v1/ratings', ratingRoutes);
app.use('/api/v1/chat', chatRoutes);

// ── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ── Global Error Handler ────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request payload is too large.' });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ── Start Server ────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 CampusConnect API running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket server initialized on ws://localhost:${PORT}`);
  console.log(`🗄️  Database mode: ${getDbStatus()}`);
  console.log(`🌐 Base URL: http://localhost:${PORT}/api/v1\n`);
});

// ── Graceful Shutdown ───────────────────────────────────────────────────────
const shutdown = async (signal) => {
  console.log(`\n${signal} received — shutting down gracefully...`);
  io.close();
  server.close(async () => {
    try {
      await closeDB();
    } catch (err) {
      console.error('Error closing MongoDB:', err.message);
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = { app, server, io };
