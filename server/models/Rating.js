const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema(
  {
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: false,
      default: null,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewerName: {
      type: String,
      required: true,
    },
    revieweeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    stars: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

ratingSchema.index(
  { transactionId: 1, reviewerId: 1 },
  {
    unique: true,
    partialFilterExpression: { transactionId: { $type: 'objectId' } },
  }
);

module.exports = mongoose.models.Rating || mongoose.model('Rating', ratingSchema);
