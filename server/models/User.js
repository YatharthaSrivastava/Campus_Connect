const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    uniqueId: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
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
    passwordHash: {
      type: String,
      select: false,
      default: null,
    },
    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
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
    collegeNameLower: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      index: true,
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
      maxlength: 500,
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
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('save', function () {
  this.collegeNameLower = (this.collegeName || '').trim().toLowerCase();
});

userSchema.index({ department: 1, isVerified: 1 });
userSchema.index({ collegeNameLower: 1, isVerified: 1 });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
