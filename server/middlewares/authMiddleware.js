const jwt = require('jsonwebtoken');
const { isFirebaseInitialized, getFirebaseAdminAuth } = require('../config/firebase');
const { getJwtSecret } = require('../config/jwt');
const StoreService = require('../services/storeService');
const { sendError } = require('../utils/apiResponse');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'Unauthorized: Missing or invalid authorization token', 401);
    }

    const token = authHeader.split(' ')[1];
    let userId = null;
    let userEmail = null;
    let userUid = null;
    let verifiedViaFirebase = false;

    try {
      const decoded = jwt.verify(token, getJwtSecret());
      userEmail = decoded.email;
      userUid = decoded.uid;
      userId = decoded.id;
    } catch {
      if (process.env.MOCK_AUTH !== 'true' && isFirebaseInitialized()) {
        try {
          const decodedFirebase = await getFirebaseAdminAuth().verifyIdToken(token);
          userEmail = decodedFirebase.email;
          userUid = decodedFirebase.uid;
          verifiedViaFirebase = true;
        } catch {
          return sendError(res, 'Unauthorized: Invalid authentication credentials', 401);
        }
      } else {
        return sendError(res, 'Unauthorized: Session expired or invalid token', 401);
      }
    }

    let user = null;
    if (userId) user = await StoreService.findUserById(userId);
    if (!user && userEmail) user = await StoreService.findUserByEmail(userEmail);
    if (!user && userUid) user = await StoreService.findUserByUid(userUid);

    if (!user) {
      if (!verifiedViaFirebase) {
        return sendError(res, 'Unauthorized: Account no longer exists. Please sign in again.', 401);
      }
      user = await StoreService.createUser({
        firebaseUid: userUid || `usr_${Date.now()}`,
        email: userEmail || '',
        fullName: userEmail ? userEmail.split('@')[0].replace(/[._]/g, ' ') : 'Student',
        department: '',
        collegeName: '',
        collegeId: '',
        academicYear: null,
        section: '',
        skillsOffered: [],
        skillsNeeded: [],
        isProfileComplete: false,
        isVerified: true,
      });
    }

    user = await StoreService.ensureUserUniqueId(user);
    req.user = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return sendError(res, 'Internal server error during authentication', 500);
  }
};

const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  return authenticate(req, res, next);
};

module.exports = { authenticate, optionalAuth };
