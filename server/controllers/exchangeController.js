const StoreService = require('../services/storeService');
const CryptoService = require('../services/cryptoService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const isParticipant = (tx, userId) => {
  if (!tx || !userId) return false;
  const uid = userId.toString();
  return tx.buyerId?.toString() === uid || tx.sellerId?.toString() === uid;
};

/**
 * POST /api/v1/exchange/initiate
 * Starts transaction handshake and generates secure OTP + Ephemeral QR Payload.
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

    // Derive buyer strictly from authenticated session
    const resolvedBuyerId = req.user._id;
    const sellerId = listing.sellerId;

    if (resolvedBuyerId.toString() === sellerId.toString()) {
      return sendError(res, 'You cannot initiate a purchase on your own listing.', 400);
    }

    const otp = CryptoService.generateOTP();
    const otpHash = CryptoService.hashOTP(otp);

    const transaction = await StoreService.createTransaction({
      listingId: listing._id,
      buyerId: resolvedBuyerId,
      sellerId,
      amount: listing.price ?? 0,
      otpHash,
      status: 'pending',
    });

    const qrPayload = CryptoService.generateQRPayload({
      transactionId: transaction._id,
      buyerId: resolvedBuyerId,
      sellerId,
      otp,
    });

    return sendSuccess(
      res,
      {
        transactionId: transaction._id,
        listingId: listing._id,
        listingTitle: listing.title,
        price: listing.price ?? 0,
        sellerId,
        sellerName: listing.sellerName,
        buyerId: resolvedBuyerId,
        otp,
        qrPayload,
        expiresInSeconds: 900,
      },
      'Purchase initiated. OTP & QR handshake generated.',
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
  initiateExchange,
  verifyExchange,
  cancelExchange,
};
