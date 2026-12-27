const express = require('express');
const router = express.Router();
const {
  getConversations,
  createConversation,
  getMessages,
  postMessage,
} = require('../controllers/chatController');
const { authenticate } = require('../middlewares/authMiddleware');

router.get('/conversations', authenticate, getConversations);
router.post('/conversations', authenticate, createConversation);
router.get('/:roomId', authenticate, getMessages);
router.post('/:roomId', authenticate, postMessage);

module.exports = router;
