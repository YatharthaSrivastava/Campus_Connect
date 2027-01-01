const StoreService = require('../services/storeService');
const CryptoService = require('../services/cryptoService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const isParticipant = (tx, userId) => {
  if (!tx || !userId) return false;
  const uid = userId.toString();
  return tx.buyerId?.toString() === uid || tx.sellerId?.toString() === uid;
};

const formatTransactionForUser = (tx, viewerUserId) => {
  const uid = viewerUserId.toString();
  const isSeller = tx.sellerId?.toString() === uid;
  const expiresAtMs = tx.expiresAt ? new Date(tx.expiresAt).getTime() : Date.now() + 900 * 1000;
  const expiresInSeconds = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));

  return {
    transactionId: tx._id.toString(),
    listingId: tx.listingId?.toString() || '',
    listingTitle: tx.listingTitle || 'Campus Marketplace Item',
    price: tx.amount ?? 0,
    sellerId: tx.sellerId?.toString() || '',
    sellerName: tx.sellerName || 'Seller',
    buyerId: tx.buyerId?.toString() || '',
    buyerName: tx.buyerName || 'Buyer',
    collegeName: tx.collegeName || '',
    status: tx.status,
    role: isSeller ? 'seller' : 'buyer',
    expiresInSeconds,
    // Reveal the OTP & QR payload strictly to the seller (who displays it at meetup)
    ...(isSeller && tx.status === 'pending'
      ? {
          otp: CryptoService.decryptOTP(tx.pendingOtpEnc),
          qrPayload: tx.qrPayload || '',
        }
      : {}),
  };
};

/**
 * GET /api/v1/exchange/active
 * Returns active pending handshakes for the authenticated user (buyer or seller).
 */
const getActiveExchanges = async (req, res) => {
  try {
    const active = await StoreService.getActiveTransactionsForUser(req.user._id);
    const formatted = active.map((tx) => formatTransactionForUser(tx, req.user._id));
    return sendSuccess(res, formatted, 'Active handshakes retrieved.');
  } catch (err) {
    console.error('getActiveExchanges error:', err);
    return sendError(res, 'Failed to fetch active handshakes', 500);
  }
};

/**
 * POST /api/v1/exchange/initiate
 * Starts transaction handshake, notifies the seller in real time over WebSocket,
 * and returns the handshake session.
 */
const initiateExchange = async (req, res) => {
  try {
    const { listingId } = req.body || {};

    if (!listingId) {
      return sendError(res, 'Missing required parameter: listingId', 400);
    }

    const listing = await StoreService.getListingById(listingId);
    if (!listing) {
      return sendError(res, 'Requested resource or listing ID does not exist.', 404);
    }

    if (listing.status !== 'active') {
      return sendError(res, 'This item is no longer available for purchase.', 409);
    }

    const buyerCollege = (req.user?.collegeName || '').trim().toLowerCase();
    const listingCollege = (listing.collegeNameLower || listing.collegeName || '').trim().toLowerCase();
    if (!buyerCollege || !listingCollege || buyerCollege !== listingCollege) {
      return sendError(
        res,
        'Forbidden: You can only purchase items listed within your own college.',
        403
      );
    }

    const resolvedBuyerId = req.user._id;
    const sellerId = listing.sellerId;

    if (resolvedBuyerId.toString() === sellerId.toString()) {
      return sendError(res, 'You cannot initiate a purchase on your own listing.', 400);
    }

    const otp = CryptoService.generateOTP();
    const otpHash = CryptoService.hashOTP(otp);
    const pendingOtpEnc = CryptoService.encryptOTP(otp);

    const transaction = await StoreService.createTransaction({
      listingId: listing._id,
      listingTitle: listing.title,
      buyerId: resolvedBuyerId,
      buyerName: req.user.fullName || 'Buyer',
      sellerId,
      sellerName: listing.sellerName || 'Seller',
      collegeName: listing.collegeName || req.user.collegeName || '',
      amount: listing.price ?? 0,
      otpHash,
      pendingOtpEnc,
      status: 'pending',
    });

    const qrPayload = CryptoService.generateQRPayload({
      transactionId: transaction._id,
      buyerId: resolvedBuyerId,
      sellerId,
      otp,
    });

    await StoreService.attachPendingHandshakeSecrets(transaction._id, {
      pendingOtpEnc,
      qrPayload,
    });
    transaction.qrPayload = qrPayload;

    const sellerPayload = formatTransactionForUser(transaction, sellerId);
    const buyerPayload = formatTransactionForUser(transaction, resolvedBuyerId);

    // Notify seller immediately in real time on whatever page they're on
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${sellerId.toString()}`).emit('handshake_initiated', sellerPayload);
    }

    return sendSuccess(
      res,
      buyerPayload,
      'Purchase initiated. The seller has been notified to show their verification code.',
      201
    );
  } catch (err) {
    console.error('initiateExchange error:', err);
    return sendError(res, 'Failed to initiate exchange', 500);
  }
};

/**
 * POST /api/v1/exchange/verify
 * Physical meetup verification via OTP or QR (constant-time + persisted lockout).
 */
const verifyExchange = async (req, res) => {
  try {
    const { transactionId, otp, qrPayload } = req.body || {};

    if (!transactionId) {
      return sendError(res, 'transactionId is required', 400);
    }

    const tx = await StoreService.findTransactionById(transactionId);
    if (!tx) {
      return sendError(res, 'Transaction not found or expired', 404);
    }

    if (!isParticipant(tx, req.user._id)) {
      return sendError(res, 'Forbidden: You are not authorized for this transaction.', 403);
    }

    if (tx.status === 'completed') {
      return sendError(res, 'Transaction is already completed', 400);
    }

    if (tx.status !== 'pending') {
      return sendError(res, `Transaction is ${tx.status} and cannot be verified.`, 400);
    }

    if ((tx.failedAttempts || 0) >= 5) {
      return sendError(
        res,
        'Too many failed attempts. Handshake locked for security.',
        429
      );
    }

    let submittedOTP = otp;
    if (!submittedOTP && qrPayload) {
      const decodedQR = CryptoService.verifyQRPayload(qrPayload);
      if (!decodedQR || decodedQR.transactionId !== transactionId.toString()) {
        return sendError(res, 'Invalid or expired QR code', 401);
      }
      submittedOTP = decodedQR.otp;
    }

    if (!submittedOTP) {
      return sendError(res, 'Missing OTP or QR code', 400);
    }

    const isValid = CryptoService.verifyOTPHash(submittedOTP, tx.otpHash);
    if (!isValid) {
      const updated = await StoreService.incrementFailedAttempts(transactionId);
      if ((updated?.failedAttempts || 0) >= 5) {
        return sendError(
          res,
          'Too many failed attempts. Handshake locked for security.',
          429
        );
      }
      return sendError(res, 'Invalid verification OTP code.', 400);
    }

    const completedTx = await StoreService.completeTransaction(transactionId);
    if (!completedTx) {
      return sendError(res, 'Transaction was already completed or cancelled.', 409);
    }

    const resultPayload = {
      status: 'verified',
      transactionId: completedTx._id.toString(),
      completedAt: completedTx.completedAt,
      message: 'Handshake verified! Purchase transfer complete.',
    };

    const io = req.app.get('io');
    if (io) {
      io.to(`tx_${transactionId}`).emit('transaction_completed', resultPayload);
      io.to(`user_${tx.buyerId.toString()}`).emit('transaction_completed', resultPayload);
      io.to(`user_${tx.sellerId.toString()}`).emit('transaction_completed', resultPayload);
    }

    return sendSuccess(
      res,
      {
        transactionId: completedTx._id,
        status: 'completed',
        completedAt: completedTx.completedAt,
      },
      'Handshake verified! Purchase transfer complete.'
    );
  } catch (err) {
    console.error('verifyExchange error:', err);
    return sendError(res, 'Verification failed', 500);
  }
};

/**
 * POST /api/v1/exchange/cancel
 * Cancels an active pending handshake transaction in the database.
 */
const cancelExchange = async (req, res) => {
  try {
    const { transactionId } = req.body || {};
    if (!transactionId) {
      return sendError(res, 'transactionId is required', 400);
    }

    const tx = await StoreService.findTransactionById(transactionId);
    if (!tx) {
      return sendError(res, 'Transaction not found or already expired', 404);
    }

    if (!isParticipant(tx, req.user._id)) {
      return sendError(res, 'Forbidden: You are not authorized to cancel this transaction.', 403);
    }

    const cancelled = await StoreService.cancelTransaction(transactionId);
    if (!cancelled) {
      return sendError(res, 'Transaction is not pending and cannot be cancelled.', 409);
    }

    const io = req.app.get('io');
    if (io) {
      const payload = { transactionId: cancelled._id.toString(), status: 'cancelled' };
      io.to(`tx_${transactionId}`).emit('transaction_cancelled', payload);
      io.to(`user_${tx.buyerId.toString()}`).emit('transaction_cancelled', payload);
      io.to(`user_${tx.sellerId.toString()}`).emit('transaction_cancelled', payload);
    }

    return sendSuccess(
      res,
      {
        transactionId: cancelled._id,
        status: 'cancelled',
        cancelledAt: cancelled.cancelledAt,
      },
      'Handshake cancelled.'
    );
  } catch (err) {
    console.error('cancelExchange error:', err);
    return sendError(res, 'Failed to cancel exchange', 500);
  }
};

module.exports = {
  getActiveExchanges,
  initiateExchange,
  verifyExchange,
  cancelExchange,
};
