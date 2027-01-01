const StoreService = require('../services/storeService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const isUserInConversation = (conv, user) => {
  if (!conv) return false;
  const uid = user._id.toString();
  const email = (user.email || '').toLowerCase();
  return (conv.participants || []).some(
    (p) => (uid && p.id === uid) || (email && (p.email || '').toLowerCase() === email)
  );
};

const roomIdIncludesUser = (roomId, user) => {
  const uid = user._id.toString();
  return Boolean(roomId && uid && roomId.includes(uid));
};

/**
 * GET /api/v1/chat/conversations
 * Lists all 1-on-1 conversations (marketplace enquiries + peer/mentor DMs) for the current user
 */
const getConversations = async (req, res) => {
  try {
    const user = req.user;
    const conversations = await StoreService.getUserConversations(user._id, user.email);
    return sendSuccess(res, conversations, 'Conversations retrieved.');
  } catch (err) {
    console.error('getConversations error:', err);
    return sendError(res, 'Failed to fetch conversations', 500);
  }
};

/**
 * POST /api/v1/chat/conversations
 * Starts or retrieves a 1-on-1 conversation (direct peer/mentor DM or marketplace item chat)
 */
const createConversation = async (req, res) => {
  try {
    const user = req.user;
    const {
      roomId: providedRoomId,
      peerId,
      peerName,
      peerEmail,
      peerUniqueId,
      type = 'direct',
      listingId = null,
      listingTitle = '',
      listingPrice = null,
    } = req.body || {};

    if (!peerId && !providedRoomId) {
      return sendError(res, 'peerId or roomId is required', 400);
    }

    const myId = user._id.toString();
    const sortedIds = [myId, (peerId || '').toString()].sort().join('_');
    const roomId =
      providedRoomId ||
      (listingId ? `dm_${listingId}_${sortedIds}` : `direct_${sortedIds}`);

    // Prevent joining someone else's existing conversation
    const existing = await StoreService.getConversationByRoomId(roomId);
    if (existing && !isUserInConversation(existing, user)) {
      return sendError(res, 'Forbidden: You are not a participant in this conversation.', 403);
    }

    const conv = await StoreService.upsertConversation({
      roomId,
      type: listingId ? 'marketplace' : type,
      participants: [
        {
          id: myId,
          name: user.fullName || 'Student',
          email: user.email || '',
          uniqueId: user.uniqueId || '',
        },
        ...(peerId || peerEmail
          ? [
              {
                id: (peerId || '').toString(),
                name: peerName || 'Peer',
                email: peerEmail || '',
                uniqueId: peerUniqueId || '',
              },
            ]
          : []),
      ],
      listingId,
      listingTitle,
      listingPrice,
    });

    return sendSuccess(res, conv, 'Conversation ready.', 200);
  } catch (err) {
    console.error('createConversation error:', err);
    return sendError(res, 'Failed to start conversation', 500);
  }
};

/**
 * GET /api/v1/chat/:roomId
 * Fetch persisted 1-on-1 chat history for a room (participants only)
 */
const getMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { limit } = req.query;
    if (!roomId) {
      return sendError(res, 'roomId is required', 400);
    }

    const conv = await StoreService.getConversationByRoomId(roomId);
    if (conv && !isUserInConversation(conv, req.user)) {
      return sendError(res, 'Forbidden: You do not have access to this conversation.', 403);
    }
    if (!conv && !roomIdIncludesUser(roomId, req.user)) {
      return sendError(res, 'Forbidden: You do not have access to this conversation.', 403);
    }

    const messages = await StoreService.getDirectMessages(roomId, { limit });
    return sendSuccess(res, messages, 'Chat messages retrieved.');
  } catch (err) {
    console.error('getMessages error:', err);
    return sendError(res, 'Failed to fetch chat messages', 500);
  }
};

/**
 * POST /api/v1/chat/:roomId
 * Persist a 1-on-1 chat message (participants only)
 */
const postMessage = async (req, res) => {
  try {
    const { roomId } = req.params;
    const {
      message,
      listingId,
      listingTitle,
      listingPrice,
      type,
      participants = [],
    } = req.body || {};

    if (!roomId || !message || !message.toString().trim()) {
      return sendError(res, 'roomId and message are required', 400);
    }

    const conv = await StoreService.getConversationByRoomId(roomId);
    if (conv && !isUserInConversation(conv, req.user)) {
      return sendError(res, 'Forbidden: You are not a participant in this conversation.', 403);
    }
    if (!conv && !roomIdIncludesUser(roomId, req.user)) {
      return sendError(res, 'Forbidden: You are not a participant in this conversation.', 403);
    }

    const user = req.user;
    const saved = await StoreService.addDirectMessage({
      roomId,
      listingId,
      listingTitle,
      listingPrice,
      type,
      participants,
      senderId: user._id,
      senderName: user.fullName || 'Student',
      senderEmail: user.email || '',
      message: message.toString().trim(),
    });

    return sendSuccess(res, saved, 'Message sent', 201);
  } catch (err) {
    console.error('postMessage error:', err);
    return sendError(res, 'Failed to send message', 500);
  }
};

module.exports = { getConversations, createConversation, getMessages, postMessage };
