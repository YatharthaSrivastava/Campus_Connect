const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    collegeName: {
      type: String,
      trim: true,
      default: '',
    },
    collegeId: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    academicYear: {
      type: Number,
      default: null,
    },
    section: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    skillsOffered: {
      type: [String],
      default: [],
    },
    skillsNeeded: {
      type: [String],
      default: [],
    },
    skillLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Compound Index specified in DDD: { department: 1, isVerified: 1 }
userSchema.index({ department: 1, isVerified: 1 });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
