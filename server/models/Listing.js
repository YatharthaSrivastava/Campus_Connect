const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerName: {
      type: String,
      default: 'Verified Student',
    },
    sellerEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: true,
      enum: ['textbook', 'lab_coat', 'tool', 'electronics'],
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['active', 'reserved', 'sold'],
      default: 'active',
      index: true,
    },
    images: {
      type: [String],
      default: [],
    },
    imageVerified: {
      type: Boolean,
      default: false,
    },
    imageVerificationProvider: {
      type: String,
      default: '',
    },
    condition: {
      type: String,
      enum: ['Brand New', 'Like New', 'Gently Used', 'Good', 'Fair', 'Heavily Used'],
      default: 'Good',
    },
    conditionNotes: {
      type: String,
      default: '',
      maxlength: 500,
    },
    collegeName: {
      type: String,
      trim: true,
      default: '',
    },
    collegeNameLower: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      index: true,
    },
  },
  { timestamps: true }
);

listingSchema.pre('save', function () {
  this.collegeNameLower = (this.collegeName || '').trim().toLowerCase();
});

listingSchema.index({ status: 1, collegeNameLower: 1, category: 1, createdAt: -1 });
listingSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.models.Listing || mongoose.model('Listing', listingSchema);
