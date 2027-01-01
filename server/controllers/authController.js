const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const StoreService = require('../services/storeService');
const { verifyCollegeName } = require('../services/collegeVerifier');
const { validateInstitutionalEmail } = require('../utils/domainValidator');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { isFirebaseInitialized, getFirebaseAdminAuth } = require('../config/firebase');
const { getJwtSecret } = require('../config/jwt');

const BCRYPT_ROUNDS = 10;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const sanitizeUser = (u) => {
  const idStr = (u._id || u.id || '').toString();
  return {
    id: idStr,
    _id: idStr,
    uniqueId: u.uniqueId || '',
    email: u.email,
    role: u.role || 'student',
    fullName: u.fullName,
    collegeName: u.collegeName || '',
    department: u.department || '',
    collegeId: u.collegeId || '',
    academicYear: u.academicYear || null,
    section: u.section || '',
    bio: u.bio || '',
    avatarUrl: u.avatarUrl || '',
    isVerified: u.isVerified !== undefined ? u.isVerified : true,
    isProfileComplete: Boolean(u.isProfileComplete),
    skillsOffered: u.skillsOffered || [],
    skillsNeeded: u.skillsNeeded || [],
    skillLevel: u.skillLevel || 'intermediate',
  };
};

const sanitizePublicUser = (u) => {
  const idStr = (u._id || u.id || '').toString();
  return {
    id: idStr,
    _id: idStr,
    uniqueId: u.uniqueId || '',
    fullName: u.fullName,
    collegeName: u.collegeName || '',
    department: u.department || '',
    academicYear: u.academicYear || null,
    section: u.section || '',
    bio: u.bio || '',
    avatarUrl: u.avatarUrl || '',
    isVerified: u.isVerified !== undefined ? u.isVerified : true,
    isProfileComplete: Boolean(u.isProfileComplete),
    skillsOffered: u.skillsOffered || [],
    skillsNeeded: u.skillsNeeded || [],
    skillLevel: u.skillLevel || 'intermediate',
  };
};

const signAuthToken = (user) =>
  jwt.sign(
    {
      uid: user.firebaseUid || '',
      email: user.email,
      id: (user._id || user.id).toString(),
      role: user.role || 'student',
    },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRES_IN }
  );

/**
 * POST /api/v1/auth/verify
 * Verifies a Firebase ID token (in production) or dev mock token (only when MOCK_AUTH=true & non-prod).
 */
const verifyTokenAndDomain = async (req, res) => {
  try {
    const { idToken, domain, email, fullName, collegeName } = req.body || {};
    const isProd = process.env.NODE_ENV === 'production';

    if (isProd && process.env.MOCK_AUTH === 'true') {
      return sendError(res, 'MOCK_AUTH is disabled in production.', 403);
    }

    let verifiedEmail = '';
    let uid = '';
    let displayName = '';
    let avatarUrl = '';
    let isEmailVerified = false;
    let signInProvider = '';

    if (process.env.MOCK_AUTH !== 'true') {
      if (!isFirebaseInitialized()) {
        return sendError(
          res,
          'Firebase auth is not configured on this server. Please use email and password login.',
          501
        );
      }
      if (!idToken || idToken === 'mock_token') {
        return sendError(res, 'Valid Firebase bearer token is required.', 401);
      }
      try {
        const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
        uid = decoded.uid;
        verifiedEmail = (decoded.email || '').toLowerCase().trim();
        displayName = (decoded.name || '').trim();
        avatarUrl = (decoded.picture || '').trim();
        signInProvider = decoded.firebase?.sign_in_provider || '';
        isEmailVerified = Boolean(decoded.email_verified) || signInProvider === 'google.com';
      } catch {
        return sendError(res, 'Missing or expired Firebase bearer token.', 401);
      }

      if (!verifiedEmail) {
        return sendError(res, 'Firebase account is missing a valid email address.', 400);
      }

      if (!isEmailVerified) {
        return res.status(403).json({
          success: false,
          code: 'EMAIL_NOT_VERIFIED',
          message:
            'Please verify your email address before signing in. Check your inbox (and spam folder).',
        });
      }
    } else {
      const rawEmail = email || (domain && domain.includes('@') ? domain : '');
      const check = validateInstitutionalEmail(rawEmail);
      if (!check.valid) {
        return sendError(res, check.reason, 400);
      }
      verifiedEmail = rawEmail.trim().toLowerCase();
      uid = `uid_${crypto.randomBytes(8).toString('hex')}`;
      isEmailVerified = true;
    }

    let user = await StoreService.findUserByEmail(verifiedEmail);
    let verifiedCollegeName = '';
    if (collegeName && collegeName.toString().trim()) {
      let collegeCheck;
      try {
        collegeCheck = await verifyCollegeName(collegeName);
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
      verifiedCollegeName = collegeCheck.normalizedName;
    }

    if (!user) {
      const resolvedName =
        (fullName && fullName.trim()) ||
        displayName ||
        verifiedEmail.split('@')[0].replace(/[._]/g, ' ');
      user = await StoreService.createUser({
        firebaseUid: uid,
        email: verifiedEmail,
        fullName: resolvedName,
        department: '',
        collegeName: verifiedCollegeName,
        collegeId: '',
        academicYear: null,
        section: '',
        avatarUrl,
        skillsOffered: [],
        skillsNeeded: [],
        isProfileComplete: false,
        isVerified: isEmailVerified,
      });
    } else {
      const updates = {};
      if (isEmailVerified && !user.isVerified) updates.isVerified = true;
      if (avatarUrl && !user.avatarUrl) updates.avatarUrl = avatarUrl;
      if (uid && user.firebaseUid?.startsWith('local_')) updates.firebaseUid = uid;
      if (verifiedCollegeName && !user.collegeName) {
        updates.collegeName = verifiedCollegeName;
      }
      if (Object.keys(updates).length > 0) {
        const updated = await StoreService.updateUser(user._id, updates);
        if (updated) user = updated;
      }
    }

    user = await StoreService.ensureUserUniqueId(user);
    const token = signAuthToken(user);
    return sendSuccess(
      res,
      {
        token,
        user: sanitizeUser(user),
      },
      'Authentication verified.'
    );
  } catch (err) {
    console.error('Verify error:', err);
    return sendError(res, 'Authentication verification failed', 500);
  }
};

/**
 * GET /api/v1/auth/session
 * Fetches current authenticated user profile context.
 */
const getSession = async (req, res) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    const user = await StoreService.ensureUserUniqueId(req.user);
    return sendSuccess(res, sanitizeUser(user));
  } catch (err) {
    console.error('Session error:', err);
    return sendError(res, 'Failed to fetch session', 500);
  }
};

/**
 * POST /api/v1/auth/register
 * Creates a new student account with a bcrypt-hashed password.
 */
const register = async (req, res) => {
  try {
    const { email, password, fullName, department, collegeName } = req.body || {};

    const check = validateInstitutionalEmail(email);
    if (!check.valid) {
      return sendError(res, check.reason, 400);
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return sendError(res, 'Password must be at least 8 characters long.', 400);
    }

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return sendError(res, 'Full name must be at least 2 characters.', 400);
    }

    if (!collegeName || typeof collegeName !== 'string' || !collegeName.trim()) {
      return sendError(res, 'College / University name is required.', 400);
    }

    let collegeCheck;
    try {
      collegeCheck = await verifyCollegeName(collegeName);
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

    const cleanEmail = email.trim().toLowerCase();
    const existingUser = await StoreService.findUserByEmail(cleanEmail);
    if (existingUser) {
      return sendError(res, 'An account with this email already exists. Please log in.', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = await StoreService.createUser({
      firebaseUid: `local_${crypto.randomBytes(12).toString('hex')}`,
      email: cleanEmail,
      passwordHash,
      fullName: fullName.trim(),
      collegeName: collegeCheck.normalizedName,
      department: (department && department.trim()) || '',
      collegeId: '',
      academicYear: null,
      section: '',
      bio: '',
      skillsOffered: [],
      skillsNeeded: [],
      isVerified: true,
      isProfileComplete: false,
      role: 'student',
    });

    const safeUser = sanitizeUser(user);
    const token = signAuthToken(user);

    return sendSuccess(res, { token, user: safeUser }, 'Account created successfully', 201);
  } catch (err) {
    if (err && err.code === 11000) {
      return sendError(res, 'An account with this email already exists. Please log in.', 409);
    }
    console.error('Register error:', err);
    return sendError(res, 'Registration failed. Please try again.', 500);
  }
};

/**
 * POST /api/v1/auth/login
 * Authenticates an existing student account using email + bcrypt password verification.
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    const check = validateInstitutionalEmail(email);
    if (!check.valid) {
      return sendError(res, check.reason, 400);
    }

    if (!password || typeof password !== 'string') {
      return sendError(res, 'Password is required.', 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await StoreService.findUserByEmail(cleanEmail, { includePassword: true });

    if (!user || !user.passwordHash) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    const ensuredUser = await StoreService.ensureUserUniqueId(user);
    const safeUser = sanitizeUser(ensuredUser);
    const token = signAuthToken(ensuredUser);

    return sendSuccess(res, { token, user: safeUser }, 'Logged in successfully');
  } catch (err) {
    console.error('Login error:', err);
    return sendError(res, 'Login failed', 500);
  }
};

/**
 * POST /api/v1/auth/verify-college
 * Validates a college name against the curated list or Gemini AI (for custom "Other" entries).
 */
const verifyCollege = async (req, res) => {
  try {
    const { collegeName } = req.body || {};
    if (!collegeName || typeof collegeName !== 'string' || !collegeName.trim()) {
      return sendError(res, 'Please enter your college or university name.', 400);
    }

    let result;
    try {
      result = await verifyCollegeName(collegeName);
    } catch (verifyErr) {
      return sendError(
        res,
        verifyErr.message || 'College verification failed.',
        verifyErr.statusCode || 400
      );
    }

    if (!result.valid) {
      return sendError(
        res,
        `College name could not be verified: ${result.reason}`,
        400
      );
    }

    return sendSuccess(res, result, 'College verified.');
  } catch (err) {
    console.error('verifyCollege error:', err);
    return sendError(res, 'Failed to verify college name.', 500);
  }
};

module.exports = {
  verifyTokenAndDomain,
  verifyCollege,
  getSession,
  register,
  login,
  sanitizeUser,
  sanitizePublicUser,
};
