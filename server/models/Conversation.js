const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    name: { type: String, default: 'Student' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    uniqueId: { type: String, uppercase: true, trim: true, default: '' },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['direct', 'marketplace'],
      default: 'direct',
    },
    participants: {
      type: [participantSchema],
      default: [],
    },
    listingId: {
      type: String,
      default: null,
      index: true,
    },
    listingTitle: {
      type: String,
      default: '',
    },
    listingPrice: {
      type: Number,
      default: null,
    },
    lastMessage: {
      type: String,
      default: '',
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ 'participants.id': 1, lastMessageAt: -1 });
conversationSchema.index({ 'participants.email': 1, lastMessageAt: -1 });

module.exports = mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
