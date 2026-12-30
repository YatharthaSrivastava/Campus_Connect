const mongoose = require('mongoose');

let listenersAttached = false;
let fallbackMode = false;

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

  try {
    await mongoose.connect(uri.trim(), {
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    fallbackMode = false;
    return true;
  } catch (error) {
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
