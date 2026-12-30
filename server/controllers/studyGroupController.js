const StoreService = require('../services/storeService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * GET /api/v1/study-groups
 * Retrieves active study sessions scoped to the user's college (when authenticated) with pagination.
 */
const getStudyGroups = async (req, res) => {
  try {
    const { page = 1, limit = 50, college } = req.query;
    const collegeName = college || req.user?.collegeName || '';
    const sessions = await StoreService.getStudySessions({ collegeName, page, limit });
    return sendSuccess(res, sessions, 'Active study groups retrieved.');
  } catch (err) {
    console.error('getStudyGroups error:', err);
    return sendError(res, 'Failed to fetch study groups', 500);
  }
};

/**
 * POST /api/v1/study-groups
 * Creates a real-time subject-based study group session.
 */
const createStudyGroup = async (req, res) => {
  try {
    const { subject, location, subjectCode, maxParticipants, coordinates } = req.body || {};

    if (!subject || !location) {
      return sendError(
        res,
        'Missing required parameters: subject and location are required.',
        400
      );
    }

    const creator = req.user;
    const resolvedSubjectCode = (subjectCode || subject.trim().split(/\s+/)[0] || 'GENERAL')
      .toUpperCase()
      .slice(0, 12);

    const sessionData = {
      subjectCode: resolvedSubjectCode,
      subject: subject.trim(),
      location: location.trim(),
      creatorId: creator._id,
      creatorName: creator.fullName || 'Verified Student',
      collegeName: creator.collegeName || '',
      maxParticipants: maxParticipants ? Math.min(50, Math.max(2, Number(maxParticipants) || 6)) : 6,
    };

    if (Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(Number.isFinite)) {
      sessionData.locationCoordinates = {
        type: 'Point',
        coordinates,
      };
    }

    const newSession = await StoreService.createStudySession(sessionData);
    return sendSuccess(res, newSession, 'Study group created successfully', 201);
  } catch (err) {
    console.error('createStudyGroup error:', err);
    return sendError(res, 'Failed to create study group', 500);
  }
};

module.exports = {
  getStudyGroups,
  createStudyGroup,
};
