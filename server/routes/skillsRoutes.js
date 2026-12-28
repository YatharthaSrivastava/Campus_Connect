const express = require('express');
const router = express.Router();
const { matchSkills } = require('../controllers/skillsController');
const { authenticate } = require('../middlewares/authMiddleware');

// GET /skills/match - Matches user with peers from the same college
router.get('/match', authenticate, matchSkills);

module.exports = router;
