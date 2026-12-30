const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
      index: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    listingTitle: {
      type: String,
      default: '',
    },
    buyerName: {
      type: String,
      default: 'Buyer',
    },
    sellerName: {
      type: String,
      default: 'Seller',
    },
    collegeName: {
      type: String,
      default: '',
    },
    otpHash: {
      type: String,
      required: true,
    },
    // AES-256-GCM encrypted OTP & QR JWT stored ONLY while pending so the seller can view/display it.
    // Both are $unset on completion/cancellation.
    pendingOtpEnc: {
      type: String,
      default: undefined,
    },
    qrPayload: {
      type: String,
      default: undefined,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'cancelled', 'expired'],
      default: 'pending',
      index: true,
    },
    failedAttempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    amount: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    // Set ONLY for pending transactions; $unset on completion/cancellation so history is never deleted.
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 15 * 60 * 1000),
    },
  },
  { timestamps: true }
);

transactionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
transactionSchema.index({ buyerId: 1, createdAt: -1 });
transactionSchema.index({ sellerId: 1, createdAt: -1 });

module.exports = mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);
