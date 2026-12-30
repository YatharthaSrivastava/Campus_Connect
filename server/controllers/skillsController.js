const StoreService = require('../services/storeService');
const { sanitizePublicUser } = require('./authController');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * GET /api/v1/skills/match
 * Query Params: subjectCode, skillLevel, department, page, limit
 * Matches user with peers from the same college for 1-on-1 tutoring / code reviews.
 */
const matchSkills = async (req, res) => {
  try {
    const { subjectCode, skillLevel, department, page, limit } = req.query;
    const userCollege = (req.user?.collegeName || '').trim();

    if (!userCollege) {
      return sendSuccess(
        res,
        [],
        'Select your college in your profile to see peers from your campus.'
      );
    }

    const peers = await StoreService.searchUsers({
      department,
      skillLevel,
      subjectCode,
      collegeName: userCollege,
      page,
      limit,
    });

    const currentUserId = req.user?._id?.toString();
    const filteredPeers = peers
      .filter((p) => p._id.toString() !== currentUserId)
      .map(sanitizePublicUser);

    return sendSuccess(
      res,
      filteredPeers,
      `Found ${filteredPeers.length} peer mentors from ${userCollege}.`
    );
  } catch (err) {
    console.error('matchSkills error:', err);
    return sendError(res, 'Failed to match peer mentors', 500);
  }
};

module.exports = {
  matchSkills,
};
