const dns = require('dns');
const mongoose = require('mongoose');

let listenersAttached = false;
let fallbackMode = false;

const isSrvDnsError = (err) => {
  const msg = err?.message || '';
  return (
    msg.includes('querySrv ECONNREFUSED') ||
    msg.includes('querySrv ETIMEOUT') ||
    msg.includes('querySrv ENOTFOUND') ||
    err?.code === 'ECONNREFUSED'
  );
};

const isPlaceholderUri = (uri) => {
  if (!uri || !uri.trim()) return true;
  return (
    uri.includes('<password>') ||
    uri.includes('<user>') ||
    uri.includes('<db_password>') ||
    uri.includes('cluster.mongodb.net') ||
    uri.includes('cluster0.mongodb.net')
  );
};

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    fallbackMode = false;
    console.log(`✅ MongoDB connected: ${mongoose.connection.host}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️ MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('🔄 MongoDB reconnected.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error:', err.message);
  });
};

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return true;

  const isProd = process.env.NODE_ENV === 'production';
  const uri = process.env.MONGODB_URI;

  if (isPlaceholderUri(uri)) {
    if (isProd) {
      console.error('❌ FATAL: A valid MONGODB_URI is required in production.');
      process.exit(1);
    }
    fallbackMode = true;
    console.log('⚠️ No live MongoDB Atlas connection string configured in .env');
    console.log('💡 CampusConnect is running in In-Memory / Resilient Fallback Mode (dev only).');
    return false;
  }

  attachConnectionListeners();

  const connectOptions = {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };

  try {
    await mongoose.connect(uri.trim(), connectOptions);
    fallbackMode = false;
    return true;
  } catch (error) {
    // Windows / local router DNS sometimes causes Node c-ares to refuse mongodb+srv lookups
    // (e.g. default server set to 127.0.0.1). Retry once with public DNS resolvers.
    if (uri.trim().startsWith('mongodb+srv://') && isSrvDnsError(error)) {
      try {
        console.warn(`⚠️ SRV DNS lookup failed (${error.message}). Retrying with public DNS (8.8.8.8, 1.1.1.1)...`);
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(uri.trim(), connectOptions);
        fallbackMode = false;
        return true;
      } catch (retryError) {
        error = retryError;
      }
    }

    if (isProd) {
      console.error(`❌ FATAL: MongoDB connection failed in production: ${error.message}`);
      process.exit(1);
    }
    fallbackMode = true;
    console.warn(`⚠️ MongoDB connection not available (${error.message}).`);
    console.log('💡 CampusConnect is running in In-Memory / Resilient Fallback Mode (dev only).');
    return false;
  }
};

const getIsConnected = () => mongoose.connection.readyState === 1;

const getDbStatus = () => {
  const state = mongoose.connection.readyState;
  if (state === 1) return 'connected';
  if (state === 2) return 'connecting';
  if (fallbackMode) return 'in-memory';
  return 'disconnected';
};

const closeDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

module.exports = { connectDB, getIsConnected, getDbStatus, closeDB };
