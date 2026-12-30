const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/apiResponse');

const getClientKey = (req) => {
  if (req.user && req.user._id) {
    return `user:${req.user._id.toString()}`;
  }
  return `ip:${req.ip || 'unknown'}`;
};

/**
 * General API rate limiter
 * Higher IP budget for shared campus Wi-Fi NAT networks (per-user when authenticated).
 */
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientKey,
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
  handler: (_req, res) => {
    return sendError(res, 'Too many requests. Please try again later.', 429);
  },
});

/**
 * Auth route rate limiter
 * 25 attempts per 15 minutes per IP (accommodates shared campus NAT while mitigating brute force)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  handler: (_req, res) => {
    return sendError(
      res,
      'Too many authentication attempts. Please try again in 15 minutes.',
      429
    );
  },
});

/**
 * OTP Verification rate limiter
 * 5 attempts per 15 minutes per user (or IP)
 */
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getClientKey,
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
  handler: (_req, res) => {
    return sendError(
      res,
      'Too many OTP verification attempts. Your session is locked for 15 minutes.',
      429
    );
  },
});

module.exports = { generalLimiter, authLimiter, otpLimiter };
