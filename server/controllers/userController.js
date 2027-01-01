const StoreService = require('../services/storeService');
const { verifyCollegeName } = require('../services/collegeVerifier');
const { sanitizeUser, sanitizePublicUser } = require('./authController');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * PATCH /api/v1/users/profile
 */
const updateProfile = async (req, res) => {
  try {
    const ALLOWED_FIELDS = [
      'fullName',
      'collegeName',
      'collegeId',
      'department',
      'academicYear',
      'section',
      'bio',
      'avatarUrl',
      'skillsOffered',
      'skillsNeeded',
      'skillLevel',
    ];

    const updates = {};
    ALLOWED_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return sendError(res, 'No valid fields provided for update', 400);
    }

    // Ensure user's college field is never empty, and verify custom entries with Gemini
    if (updates.collegeName !== undefined) {
      const rawCollege = (updates.collegeName || '').toString().trim();
      if (!rawCollege) {
        return sendError(res, 'College / University name cannot be empty.', 400);
      }

      const currentCollege = (req.user?.collegeName || '').trim().toLowerCase();
      if (rawCollege.toLowerCase() !== currentCollege) {
        let collegeCheck;
        try {
          collegeCheck = await verifyCollegeName(rawCollege);
        } catch (verifyErr) {
          return sendError(
            res,
            verifyErr.message || 'College verification failed.',
            verifyErr.statusCode || 400
          );
        }
        if (!collegeCheck.valid) {
          return sendError(
            res,
            `Invalid college name: ${collegeCheck.reason}`,
            400
          );
        }
        updates.collegeName = collegeCheck.normalizedName;
      } else {
        updates.collegeName = rawCollege;
      }
    } else if (!req.user?.collegeName || !req.user.collegeName.trim()) {
      return sendError(res, 'Please select or enter your college / university name.', 400);
    }

    if (updates.skillsOffered && Array.isArray(updates.skillsOffered)) {
      updates.skillsOffered = updates.skillsOffered.map((s) => s.trim()).filter(Boolean).slice(0, 10);
    }
    if (updates.skillsNeeded && Array.isArray(updates.skillsNeeded)) {
      updates.skillsNeeded = updates.skillsNeeded.map((s) => s.trim()).filter(Boolean).slice(0, 10);
    }

    updates.isProfileComplete = true;

    const updatedUser = await StoreService.updateUser(req.user._id, updates);

    return sendSuccess(res, updatedUser ? sanitizeUser(updatedUser) : null, 'Profile updated successfully');
  } catch (err) {
    console.error('updateProfile error:', err);
    return sendError(res, 'Failed to update profile', 500);
  }
};

/**
 * GET /api/v1/users/find-by-id?uniqueId=CC-XXXXXX
 * Finds any CampusConnect user across colleges by their exact Unique ID for direct messaging.
 */
const findUserByUniqueId = async (req, res) => {
  try {
    const rawId = (req.query?.uniqueId || '').toString().trim().toUpperCase();
    if (!rawId) {
      return sendError(res, 'Please enter a Unique ID to search.', 400);
    }

    const user = await StoreService.findUserByUniqueId(rawId);
    if (!user) {
      return sendError(res, `No student found with Unique ID "${rawId}".`, 404);
    }

    const ensuredUser = await StoreService.ensureUserUniqueId(user);
    const publicProfile = sanitizePublicUser(ensuredUser);
    const isSelf = ensuredUser._id.toString() === req.user?._id?.toString();

    return sendSuccess(
      res,
      { ...publicProfile, isSelf },
      isSelf ? 'This is your own Unique ID.' : 'User found.'
    );
  } catch (err) {
    console.error('findUserByUniqueId error:', err);
    return sendError(res, 'Failed to search user by Unique ID', 500);
  }
};

/**
 * GET /api/v1/users/:userId
 */
const getUserById = async (req, res) => {
  try {
    const user = await StoreService.findUserById(req.params.userId);
    if (!user) {
      return sendError(res, 'User not found', 404);
    }
    const isSelf = user._id.toString() === req.user?._id?.toString();
    return sendSuccess(res, isSelf ? sanitizeUser(user) : sanitizePublicUser(user));
  } catch (err) {
    console.error('getUserById error:', err);
    return sendError(res, 'Failed to fetch user', 500);
  }
};

/**
 * GET /api/v1/users/search
 */
const searchUsers = async (req, res) => {
  try {
    const { skill, department, page, limit } = req.query;
    const users = await StoreService.searchUsers({
      department,
      subjectCode: skill,
      collegeName: req.user?.collegeName || '',
      page,
      limit,
    });
    return sendSuccess(res, users.map(sanitizePublicUser), 'Peers found');
  } catch (err) {
    console.error('searchUsers error:', err);
    return sendError(res, 'Failed to search users', 500);
  }
};

/**
 * GET /api/v1/users/leaderboard
 * Returns only real peers from the same college as the logged-in user
 */
const getLeaderboard = async (req, res) => {
  try {
    const userCollege = (req.user?.collegeName || '').trim();
    if (!userCollege) {
      return sendSuccess(res, [], 'Set your college to see peers from your campus.');
    }
    const users = await StoreService.searchUsers({ collegeName: userCollege });
    const currentUserId = req.user?._id?.toString();
    const peers = users
      .filter((u) => u._id.toString() !== currentUserId)
      .map(sanitizePublicUser);
    return sendSuccess(res, peers, 'Same-college peers');
  } catch (err) {
    console.error('getLeaderboard error:', err);
    return sendError(res, 'Failed to fetch members', 500);
  }
};

/**
 * GET /api/v1/users/transactions/my
 */
const getMyTransactions = async (req, res) => {
  try {
    const transactions = await StoreService.getUserTransactions(req.user._id);
    return sendSuccess(res, transactions, 'Transactions fetched successfully');
  } catch (err) {
    console.error('getMyTransactions error:', err);
    return sendError(res, 'Failed to fetch user transactions', 500);
  }
};

module.exports = {
  updateProfile,
  getUserById,
  findUserByUniqueId,
  searchUsers,
  getLeaderboard,
  getMyTransactions,
};
