const express = require('express');
const router = express.Router();
const {
  getActiveExchanges,
  initiateExchange,
  verifyExchange,
  cancelExchange,
} = require('../controllers/exchangeController');
const { authenticate } = require('../middlewares/authMiddleware');
const { otpLimiter } = require('../middlewares/rateLimiter');

// GET /exchange/active - Fetches active pending handshakes for buyer or seller
router.get('/active', authenticate, getActiveExchanges);

// POST /exchange/initiate - Starts transaction handshake and notifies seller
router.post('/initiate', authenticate, initiateExchange);

// POST /exchange/verify - Physical meetup validation via OTP or QR
router.post('/verify', authenticate, otpLimiter, verifyExchange);

// POST /exchange/cancel - Cancels a pending handshake transaction
router.post('/cancel', authenticate, cancelExchange);

module.exports = router;
