const express = require('express');
const router = express.Router();
const {
  updateProfile,
  getUserById,
  findUserByUniqueId,
  searchUsers,
  getLeaderboard,
  getMyTransactions,
} = require('../controllers/userController');
const { authenticate } = require('../middlewares/authMiddleware');

// All user routes require authentication
router.use(authenticate);

router.patch('/profile', updateProfile);
router.get('/leaderboard', getLeaderboard);
router.get('/transactions/my', getMyTransactions);
router.get('/search', searchUsers);
router.get('/find-by-id', findUserByUniqueId);
router.get('/:userId', getUserById);
router.get('/:userId/profile', getUserById);

module.exports = router;
