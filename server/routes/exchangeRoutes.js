const express = require('express');
const router = express.Router();
const {
  initiateExchange,
  verifyExchange,
  cancelExchange,
} = require('../controllers/exchangeController');
const { authenticate } = require('../middlewares/authMiddleware');
const { otpLimiter } = require('../middlewares/rateLimiter');

// POST /exchange/initiate - Starts transaction handshake and generates secure OTP
router.post('/initiate', authenticate, initiateExchange);

// POST /exchange/verify - Physical meetup validation via OTP or QR
router.post('/verify', authenticate, otpLimiter, verifyExchange);

// POST /exchange/cancel - Cancels a pending handshake transaction
router.post('/cancel', authenticate, cancelExchange);

module.exports = router;
