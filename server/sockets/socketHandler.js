const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/jwt');
const CryptoService = require('../services/cryptoService');
const StoreService = require('../services/storeService');

const isUserInConversation = (conv, user) => {
  if (!conv || !user) return false;
  const uid = user._id.toString();
  const email = (user.email || '').toLowerCase();
  return (conv.participants || []).some(
    (p) => (uid && p.id === uid) || (email && (p.email || '').toLowerCase() === email)
  );
};

const roomIdIncludesUser = (roomId, user) => {
  const uid = user?._id?.toString();
  return Boolean(roomId && uid && roomId.includes(uid));
};

const initSocketHandlers = (io) => {
  // Track message rates per user: map of userId -> array of timestamps
  const messageTracker = new Map();

  // Authenticate every WebSocket connection with JWT
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const token =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null);

      if (!token) {
        return next(new Error('Unauthorized: Missing authentication token'));
      }

      const decoded = jwt.verify(token, getJwtSecret());
      let user = null;
      if (decoded.id) user = await StoreService.findUserById(decoded.id);
      if (!user && decoded.email) user = await StoreService.findUserByEmail(decoded.email);

      if (!user) {
        return next(new Error('Unauthorized: User not found'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Unauthorized: Invalid or expired token'));
    }
  });

  const checkRateLimit = (socket) => {
    const key = socket.user._id.toString();
    const now = Date.now();
    let timestamps = messageTracker.get(key) || [];
    timestamps = timestamps.filter((t) => now - t < 60000);
    if (timestamps.length >= 30) {
      socket.emit('error', { message: 'Chat rate limit reached (max 30 msgs/min).' });
      return false;
    }
    timestamps.push(now);
    messageTracker.set(key, timestamps);
    return true;
  };

  io.on('connection', (socket) => {
    const user = socket.user;
    // Personal notification room so sellers receive live incoming handshake requests on any page
    socket.join(`user_${user._id}`);
    console.log(`🔌 Client connected to WebSocket: ${socket.id} (${user._id})`);

    socket.on('join_transaction_room', async (data) => {
      const txId = data?.transactionId;
      if (!txId) return;
      try {
        const tx = await StoreService.findTransactionById(txId);
        if (!tx) return;
        const uid = user._id.toString();
        if (tx.buyerId?.toString() === uid || tx.sellerId?.toString() === uid) {
          socket.join(`tx_${txId}`);
        }
      } catch (err) {
        console.error('join_transaction_room error:', err);
      }
    });

    socket.on('join_study_room', (data) => {
      const roomId = data?.roomId || 'default_study_room';
      socket.join(roomId);
      socket.emit('room_joined', {
        roomId,
        status: 'success',
        message: `Connected to ${roomId} live study channel`,
      });
    });

    socket.on('join_direct_chat', async (data) => {
      const roomId = data?.roomId;
      if (!roomId) return;

      try {
        const conv = await StoreService.getConversationByRoomId(roomId);
        if (conv && !isUserInConversation(conv, user)) {
          socket.emit('error', { message: 'Forbidden: Not a participant in this chat.' });
          return;
        }
        if (!conv && !roomIdIncludesUser(roomId, user)) {
          socket.emit('error', { message: 'Forbidden: Not a participant in this chat.' });
          return;
        }

        socket.join(roomId);
        socket.emit('direct_chat_joined', { roomId, status: 'success' });
      } catch (err) {
        console.error('join_direct_chat error:', err);
        socket.emit('error', { message: 'Failed to join chat room.' });
      }
    });

    socket.on('send_direct_message', async (payload) => {
      const {
        roomId,
        listingId,
        listingTitle,
        listingPrice,
        type,
        participants = [],
        message,
      } = payload || {};

      if (!checkRateLimit(socket)) return;
      if (!roomId || !message || !message.toString().trim()) return;

      try {
        const conv = await StoreService.getConversationByRoomId(roomId);
        if (conv && !isUserInConversation(conv, user)) {
          socket.emit('error', { message: 'Forbidden: Not a participant in this chat.' });
          return;
        }
        if (!conv && !roomIdIncludesUser(roomId, user)) {
          socket.emit('error', { message: 'Forbidden: Not a participant in this chat.' });
          return;
        }

        // Always derive sender identity from verified socket.user
        const saved = await StoreService.addDirectMessage({
          roomId,
          listingId,
          listingTitle,
          listingPrice,
          type,
          participants,
          senderId: user._id,
          senderName: user.fullName || 'Peer Student',
          senderEmail: user.email || '',
          message: message.toString().trim(),
        });
        io.to(roomId).emit('receive_direct_message', saved);
      } catch (err) {
        console.error('Direct message error:', err);
        socket.emit('error', { message: 'Failed to deliver message.' });
      }
    });

    socket.on('send_message', (payload) => {
      const { roomId, message } = payload || {};
      if (!checkRateLimit(socket)) return;

      if (roomId && message && message.toString().trim()) {
        io.to(roomId).emit('receive_message', {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          roomId,
          message: message.toString().trim().slice(0, 2000),
          senderId: user._id.toString(),
          senderName: user.fullName || 'Peer Student',
          timestamp: new Date().toISOString(),
        });
      }
    });

    socket.on('verify_handshake_qr', async (data) => {
      const { transactionId, otp, qrPayload } = data || {};
      try {
        const tx = await StoreService.findTransactionById(transactionId);
        if (!tx) {
          socket.emit('handshake_result', {
            status: 'error',
            message: 'Transaction not found or expired',
          });
          return;
        }

        const uid = user._id.toString();
        if (tx.buyerId?.toString() !== uid && tx.sellerId?.toString() !== uid) {
          socket.emit('handshake_result', {
            status: 'error',
            message: 'Forbidden: Not authorized for this transaction.',
          });
          return;
        }

        if (tx.status !== 'pending') {
          socket.emit('handshake_result', {
            status: 'error',
            message: `Transaction is already ${tx.status}.`,
          });
          return;
        }

        if ((tx.failedAttempts || 0) >= 5) {
          socket.emit('handshake_result', {
            status: 'error',
            message: 'Too many failed attempts. Handshake locked for security.',
          });
          return;
        }

        let submittedOTP = otp;
        if (!submittedOTP && qrPayload) {
          const decoded = CryptoService.verifyQRPayload(qrPayload);
          if (decoded && decoded.transactionId === transactionId.toString()) {
            submittedOTP = decoded.otp;
          }
        }

        const isValid = CryptoService.verifyOTPHash(submittedOTP, tx.otpHash);
        if (!isValid) {
          await StoreService.incrementFailedAttempts(transactionId);
          socket.emit('handshake_result', {
            status: 'error',
            message: 'Invalid OTP or QR code.',
          });
          return;
        }

        const completed = await StoreService.completeTransaction(transactionId);
        if (!completed) {
          socket.emit('handshake_result', {
            status: 'error',
            message: 'Transaction was already completed or cancelled.',
          });
          return;
        }

        const resultPayload = {
          status: 'verified',
          transactionId: completed._id.toString(),
          completedAt: completed.completedAt,
          message: 'Physical handshake verified! Purchase completed.',
        };

        socket.emit('handshake_result', resultPayload);
        io.to(`tx_${transactionId}`).emit('transaction_completed', resultPayload);
        io.to(`user_${tx.buyerId}`).emit('transaction_completed', resultPayload);
        io.to(`user_${tx.sellerId}`).emit('transaction_completed', resultPayload);
      } catch (err) {
        console.error('WebSocket handshake error:', err);
        socket.emit('handshake_result', {
          status: 'error',
          message: 'Server error during handshake verification',
        });
      }
    });

    socket.on('disconnect', () => {
      // Keep rate limit bucket briefly only if needed; clean up if empty
      const key = user._id.toString();
      const now = Date.now();
      const recent = (messageTracker.get(key) || []).filter((t) => now - t < 60000);
      if (recent.length === 0) {
        messageTracker.delete(key);
      } else {
        messageTracker.set(key, recent);
      }
    });
  });
};

module.exports = initSocketHandlers;
