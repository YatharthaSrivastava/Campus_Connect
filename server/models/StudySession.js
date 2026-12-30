const mongoose = require('mongoose');

const studySessionSchema = new mongoose.Schema(
  {
    subjectCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    creatorName: {
      type: String,
      default: 'Verified Student',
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
    location: {
      type: String,
      required: true,
      trim: true,
    },
    locationCoordinates: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
      },
    },
    attendeeList: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    maxParticipants: {
      type: Number,
      default: 6,
      min: 2,
      max: 50,
    },
    status: {
      type: String,
      enum: ['active', 'in_session', 'completed'],
      default: 'active',
    },
  },
  { timestamps: true }
);

studySessionSchema.pre('save', function () {
  this.collegeNameLower = (this.collegeName || '').trim().toLowerCase();
});

studySessionSchema.index({ locationCoordinates: '2dsphere' }, { sparse: true });
studySessionSchema.index({ collegeNameLower: 1, status: 1, createdAt: -1 });
studySessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.models.StudySession || mongoose.model('StudySession', studySessionSchema);
