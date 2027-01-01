const crypto = require('crypto');
const mongoose = require('mongoose');
const { getIsConnected } = require('../config/db');
const User = require('../models/User');
const Listing = require('../models/Listing');
const StudySession = require('../models/StudySession');
const Transaction = require('../models/Transaction');
const Rating = require('../models/Rating');
const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');

// ── In-Memory Collections (Dev fallback only — no hardcoded peers/groups) ───
const memoryRatings = [];
const memoryUsers = [];
const memoryListings = [];
const memoryStudySessions = [];
const memoryTransactions = [];
const memoryChatMessages = [];
const memoryConversations = [];

const isValidObjectId = (id) => Boolean(id) && mongoose.Types.ObjectId.isValid(id.toString());

const clampPagination = (page = 1, limit = 20, maxLimit = 50) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(maxLimit, Math.max(1, parseInt(limit, 10) || 20));
  return { page: safePage, limit: safeLimit, skip: (safePage - 1) * safeLimit };
};

const normalizeMessageDoc = (doc) => ({
  id: (doc._id || doc.id).toString(),
  roomId: doc.roomId,
  listingId: doc.listingId || null,
  senderId: doc.senderId ? doc.senderId.toString() : '',
  senderName: doc.senderName || 'Peer Student',
  senderEmail: doc.senderEmail || '',
  message: doc.message,
  timestamp: doc.createdAt
    ? new Date(doc.createdAt).toISOString()
    : doc.timestamp || new Date().toISOString(),
});

// ── Unique User ID Generator (e.g., CC-7K4M9P) ──────────────────────────────
const UNIQUE_ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const generateUniqueIdCandidate = () => {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += UNIQUE_ID_ALPHABET[crypto.randomInt(0, UNIQUE_ID_ALPHABET.length)];
  }
  return `CC-${code}`;
};

const normalizeUniqueId = (value) => (value || '').toString().trim().toUpperCase();

const normalizeConversationDoc = (doc) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    roomId: obj.roomId,
    type: obj.type || 'direct',
    participants: (obj.participants || []).map((p) => ({
      id: p.id || '',
      name: p.name || 'Student',
      email: p.email || '',
      uniqueId: p.uniqueId || '',
    })),
    listingId: obj.listingId || null,
    listingTitle: obj.listingTitle || '',
    listingPrice: obj.listingPrice !== undefined ? obj.listingPrice : null,
    lastMessage: obj.lastMessage || '',
    lastMessageAt: obj.lastMessageAt
      ? new Date(obj.lastMessageAt).toISOString()
      : new Date().toISOString(),
    createdAt: obj.createdAt
      ? new Date(obj.createdAt).toISOString()
      : new Date().toISOString(),
  };
};

// ── Store Service API ───────────────────────────────────────────────────────
const StoreService = {
  isValidObjectId,

  // Users
  async findUserByEmail(email, { includePassword = false } = {}) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return null;

    if (getIsConnected()) {
      const q = User.findOne({ email: cleanEmail });
      if (includePassword) q.select('+passwordHash');
      return await q;
    }
    return memoryUsers.find((u) => u.email.toLowerCase() === cleanEmail) || null;
  },

  async findUserByUid(uid) {
    if (!uid) return null;
    if (getIsConnected()) {
      return await User.findOne({ firebaseUid: uid });
    }
    return memoryUsers.find((u) => u.firebaseUid === uid) || null;
  },

  async findUserById(id) {
    if (!id) return null;
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await User.findById(id);
    }
    return memoryUsers.find((u) => u._id.toString() === id.toString()) || null;
  },

  async findUserByUniqueId(uniqueId) {
    const cleanId = normalizeUniqueId(uniqueId);
    if (!cleanId) return null;

    if (getIsConnected()) {
      return await User.findOne({ uniqueId: cleanId });
    }
    return memoryUsers.find((u) => normalizeUniqueId(u.uniqueId) === cleanId) || null;
  },

  async generateUniqueUserId() {
    for (let attempt = 0; attempt < 15; attempt += 1) {
      const candidate = generateUniqueIdCandidate();
      const existing = await this.findUserByUniqueId(candidate);
      if (!existing) return candidate;
    }
    return `CC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  },

  async ensureUserUniqueId(user) {
    if (!user) return null;
    if (user.uniqueId) return user;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = await this.generateUniqueUserId();
      try {
        const updated = await this.updateUser(user._id, { uniqueId: candidate });
        if (updated) return updated;
      } catch (err) {
        if (err && err.code === 11000 && err.keyPattern?.uniqueId) {
          continue;
        }
        throw err;
      }
    }
    return user;
  },

  async createUser(data) {
    const normalized = {
      ...data,
      email: (data.email || '').trim().toLowerCase(),
      collegeName: (data.collegeName || '').trim(),
      collegeNameLower: (data.collegeName || '').trim().toLowerCase(),
    };

    if (normalized.uniqueId) {
      normalized.uniqueId = normalizeUniqueId(normalized.uniqueId);
    } else {
      normalized.uniqueId = await this.generateUniqueUserId();
    }

    if (getIsConnected()) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          return await User.create(normalized);
        } catch (err) {
          if (err && err.code === 11000 && err.keyPattern?.uniqueId && !data.uniqueId) {
            normalized.uniqueId = await this.generateUniqueUserId();
            continue;
          }
          throw err;
        }
      }
      return await User.create(normalized);
    }
    const newUser = {
      _id: crypto.randomBytes(12).toString('hex'),
      isVerified: true,
      role: 'student',
      createdAt: new Date(),
      ...normalized,
    };
    memoryUsers.push(newUser);
    return newUser;
  },

  async updateUser(id, updates) {
    const normalizedUpdates = { ...updates };
    if (typeof normalizedUpdates.collegeName === 'string') {
      normalizedUpdates.collegeName = normalizedUpdates.collegeName.trim();
      normalizedUpdates.collegeNameLower = normalizedUpdates.collegeName.toLowerCase();
    }

    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await User.findByIdAndUpdate(id, { $set: normalizedUpdates }, { new: true, runValidators: true });
    }
    const idx = memoryUsers.findIndex((u) => u._id.toString() === id.toString());
    if (idx !== -1) {
      memoryUsers[idx] = { ...memoryUsers[idx], ...normalizedUpdates };
      return memoryUsers[idx];
    }
    return null;
  },

  async searchUsers({ department, skillLevel, subjectCode, collegeName, page = 1, limit = 50 }) {
    const normalizedCollege = (collegeName || '').trim().toLowerCase();
    const normalizedSubject = (subjectCode || '').trim().toLowerCase();
    const normalizedDept = (department || '').trim();

    if (!normalizedCollege) {
      return [];
    }

    const { skip, limit: safeLimit } = clampPagination(page, limit, 50);

    if (getIsConnected()) {
      const q = {
        isVerified: true,
        collegeNameLower: normalizedCollege,
      };
      if (normalizedDept) {
        const escapedDept = normalizedDept.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        q.department = { $regex: new RegExp(`^${escapedDept}$`, 'i') };
      }
      if (skillLevel) q.skillLevel = skillLevel;

      const users = await User.find(q).sort({ createdAt: -1 }).skip(skip).limit(safeLimit);
      if (!normalizedSubject) return users;
      return users.filter(
        (u) =>
          (u.skillsOffered || []).some((s) => s.toLowerCase().includes(normalizedSubject)) ||
          (u.skillsNeeded || []).some((s) => s.toLowerCase().includes(normalizedSubject))
      );
    }

    return memoryUsers
      .filter((u) => {
        const userCollege = (u.collegeName || '').trim().toLowerCase();
        if (!userCollege || userCollege !== normalizedCollege) return false;
        if (normalizedDept && (u.department || '').toLowerCase() !== normalizedDept.toLowerCase()) return false;
        if (skillLevel && u.skillLevel !== skillLevel) return false;
        if (normalizedSubject) {
          const hasOffer = (u.skillsOffered || []).some((s) => s.toLowerCase().includes(normalizedSubject));
          const hasNeed = (u.skillsNeeded || []).some((s) => s.toLowerCase().includes(normalizedSubject));
          if (!hasOffer && !hasNeed) return false;
        }
        return true;
      })
      .slice(skip, skip + safeLimit);
  },

  // Listings (strictly scoped to a single college)
  async getListings({ category, status = 'active', collegeName, page = 1, limit = 50 } = {}) {
    const normalizedCollege = (collegeName || '').trim().toLowerCase();
    if (!normalizedCollege) {
      return [];
    }

    const { skip, limit: safeLimit } = clampPagination(page, limit, 100);

    if (getIsConnected()) {
      const q = { collegeNameLower: normalizedCollege };
      if (category) q.category = category;
      if (status && status !== 'all') q.status = status;
      return await Listing.find(q).sort({ createdAt: -1 }).skip(skip).limit(safeLimit);
    }

    return memoryListings
      .filter((l) => {
        if (category && l.category !== category) return false;
        if (status && status !== 'all' && l.status !== status) return false;
        if ((l.collegeName || '').trim().toLowerCase() !== normalizedCollege) {
          return false;
        }
        return true;
      })
      .slice(skip, skip + safeLimit);
  },

  async getListingById(id) {
    if (!id) return null;
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await Listing.findById(id);
    }
    return memoryListings.find((l) => l._id.toString() === id.toString()) || null;
  },

  async createListing(data) {
    const normalized = {
      ...data,
      collegeName: (data.collegeName || '').trim(),
      collegeNameLower: (data.collegeName || '').trim().toLowerCase(),
    };

    if (getIsConnected()) {
      return await Listing.create(normalized);
    }
    const newListing = {
      _id: crypto.randomBytes(12).toString('hex'),
      status: 'active',
      createdAt: new Date(),
      ...normalized,
    };
    memoryListings.unshift(newListing);
    return newListing;
  },

  // Study Sessions
  async getStudySessions({ collegeName, page = 1, limit = 50 } = {}) {
    const { skip, limit: safeLimit } = clampPagination(page, limit, 100);
    const normalizedCollege = (collegeName || '').trim().toLowerCase();

    if (getIsConnected()) {
      const q = { status: 'active' };
      if (normalizedCollege) q.collegeNameLower = normalizedCollege;
      return await StudySession.find(q).sort({ createdAt: -1 }).skip(skip).limit(safeLimit);
    }
    return memoryStudySessions
      .filter((s) => {
        if (s.status !== 'active') return false;
        if (normalizedCollege && (s.collegeName || '').trim().toLowerCase() !== normalizedCollege) {
          return false;
        }
        return true;
      })
      .slice(skip, skip + safeLimit);
  },

  async createStudySession(data) {
    const normalized = {
      ...data,
      collegeName: (data.collegeName || '').trim(),
      collegeNameLower: (data.collegeName || '').trim().toLowerCase(),
    };

    if (getIsConnected()) {
      return await StudySession.create(normalized);
    }
    const newSession = {
      _id: crypto.randomBytes(12).toString('hex'),
      attendeeList: [normalized.creatorId],
      status: 'active',
      createdAt: new Date(),
      ...normalized,
    };
    memoryStudySessions.unshift(newSession);
    return newSession;
  },

  // Transactions & Handshake
  async createTransaction(data) {
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    if (getIsConnected()) {
      return await Transaction.create({ ...data, expiresAt });
    }
    const newTx = {
      _id: crypto.randomBytes(12).toString('hex'),
      status: 'pending',
      failedAttempts: 0,
      expiresAt,
      createdAt: new Date(),
      ...data,
    };
    memoryTransactions.push(newTx);
    return newTx;
  },

  async findTransactionById(id) {
    if (!id) return null;
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await Transaction.findById(id);
    }
    return memoryTransactions.find((t) => t._id.toString() === id.toString()) || null;
  },

  async incrementFailedAttempts(id) {
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await Transaction.findByIdAndUpdate(
        id,
        { $inc: { failedAttempts: 1 } },
        { new: true }
      );
    }
    const tx = memoryTransactions.find((t) => t._id.toString() === id.toString());
    if (tx) {
      tx.failedAttempts = (tx.failedAttempts || 0) + 1;
    }
    return tx || null;
  },

  async completeTransaction(id) {
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      const tx = await Transaction.findOneAndUpdate(
        { _id: id, status: 'pending' },
        {
          $set: { status: 'completed', completedAt: new Date() },
          $unset: { expiresAt: '', pendingOtpEnc: '', qrPayload: '' },
        },
        { new: true }
      );
      if (tx && tx.listingId) {
        await Listing.findOneAndUpdate(
          { _id: tx.listingId, status: { $ne: 'sold' } },
          { $set: { status: 'sold' } }
        );
      }
      return tx;
    }

    const tx = memoryTransactions.find(
      (t) => t._id.toString() === id.toString() && t.status === 'pending'
    );
    if (tx) {
      tx.status = 'completed';
      tx.completedAt = new Date();
      delete tx.expiresAt;
      delete tx.pendingOtpEnc;
      delete tx.qrPayload;

      const listing = memoryListings.find((l) => l._id.toString() === tx.listingId.toString());
      if (listing) listing.status = 'sold';
      return tx;
    }
    return null;
  },

  async cancelTransaction(id) {
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await Transaction.findOneAndUpdate(
        { _id: id, status: 'pending' },
        {
          $set: { status: 'cancelled', cancelledAt: new Date() },
          $unset: { expiresAt: '', pendingOtpEnc: '', qrPayload: '' },
        },
        { new: true }
      );
    }
    const tx = memoryTransactions.find(
      (t) => t._id.toString() === id.toString() && t.status === 'pending'
    );
    if (tx) {
      tx.status = 'cancelled';
      tx.cancelledAt = new Date();
      delete tx.expiresAt;
      delete tx.pendingOtpEnc;
      delete tx.qrPayload;
      return tx;
    }
    return null;
  },

  async getActiveTransactionsForUser(userId) {
    if (!userId) return [];
    const now = new Date();
    if (getIsConnected()) {
      if (!isValidObjectId(userId)) return [];
      return await Transaction.find({
        status: 'pending',
        expiresAt: { $gt: now },
        $or: [{ buyerId: userId }, { sellerId: userId }],
      }).sort({ createdAt: -1 });
    }
    const uid = userId.toString();
    return memoryTransactions
      .filter(
        (t) =>
          t.status === 'pending' &&
          (!t.expiresAt || new Date(t.expiresAt) > now) &&
          (t.buyerId?.toString() === uid || t.sellerId?.toString() === uid)
      )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  async attachPendingHandshakeSecrets(id, { pendingOtpEnc, qrPayload }) {
    if (getIsConnected()) {
      if (!isValidObjectId(id)) return null;
      return await Transaction.findByIdAndUpdate(
        id,
        { $set: { pendingOtpEnc, qrPayload } },
        { new: true }
      );
    }
    const tx = memoryTransactions.find((t) => t._id.toString() === id.toString());
    if (tx) {
      tx.pendingOtpEnc = pendingOtpEnc;
      tx.qrPayload = qrPayload;
    }
    return tx || null;
  },

  async getUserTransactions(userId) {
    if (!userId) return [];
    if (getIsConnected()) {
      if (!isValidObjectId(userId)) return [];
      return await Transaction.find({
        $or: [{ buyerId: userId }, { sellerId: userId }],
      }).sort({ createdAt: -1 });
    }
    return memoryTransactions.filter(
      (t) => t.buyerId?.toString() === userId?.toString() || t.sellerId?.toString() === userId?.toString()
    );
  },

  // Ratings & Peer Reviews
  async createRating({ transactionId, reviewerId, reviewerName, revieweeId, stars, feedback }) {
    const cleanTxId = transactionId && isValidObjectId(transactionId) ? transactionId : null;
    if (getIsConnected()) {
      return await Rating.create({
        transactionId: cleanTxId,
        reviewerId,
        reviewerName,
        revieweeId,
        stars,
        feedback,
      });
    }

    const rating = {
      _id: crypto.randomBytes(12).toString('hex'),
      transactionId: transactionId || null,
      reviewerId,
      reviewerName,
      revieweeId,
      stars,
      feedback,
      createdAt: new Date(),
    };
    memoryRatings.unshift(rating);
    return rating;
  },

  async getRatingsForUser(userId) {
    if (!userId) return [];
    if (getIsConnected()) {
      if (!isValidObjectId(userId)) return [];
      return await Rating.find({ revieweeId: userId }).sort({ createdAt: -1 });
    }
    return memoryRatings.filter((r) => r.revieweeId?.toString() === userId?.toString());
  },

  // ── 1-on-1 Direct Chat Messages & Conversations (MongoDB + dev fallback) ─
  async getConversationByRoomId(roomId) {
    if (!roomId) return null;
    if (getIsConnected()) {
      const conv = await Conversation.findOne({ roomId });
      return conv ? normalizeConversationDoc(conv) : null;
    }
    return memoryConversations.find((c) => c.roomId === roomId) || null;
  },

  async upsertConversation({
    roomId,
    type = 'direct',
    participants = [],
    listingId = null,
    listingTitle = '',
    listingPrice = null,
    lastMessage = null,
  }) {
    const cleanParticipants = participants
      .filter((p) => p && (p.id || p.email))
      .map((p) => ({
        id: (p.id || '').toString(),
        name: p.name || 'Student',
        email: (p.email || '').toLowerCase().trim(),
        uniqueId: normalizeUniqueId(p.uniqueId),
      }));

    if (getIsConnected()) {
      const existing = await Conversation.findOne({ roomId });
      if (!existing) {
        const created = await Conversation.create({
          roomId,
          type,
          participants: cleanParticipants,
          listingId: listingId ? listingId.toString() : null,
          listingTitle: listingTitle || '',
          listingPrice: listingPrice !== undefined ? listingPrice : null,
          lastMessage: lastMessage || '',
          lastMessageAt: new Date(),
        });
        return normalizeConversationDoc(created);
      }

      cleanParticipants.forEach((p) => {
        const existingP = existing.participants.find(
          (ep) => (p.id && ep.id === p.id) || (p.email && ep.email === p.email)
        );
        if (!existingP) {
          existing.participants.push(p);
        } else if (p.uniqueId && !existingP.uniqueId) {
          existingP.uniqueId = p.uniqueId;
        }
      });
      if (type && !existing.type) existing.type = type;
      if (listingId && !existing.listingId) existing.listingId = listingId.toString();
      if (listingTitle && !existing.listingTitle) existing.listingTitle = listingTitle;
      if (listingPrice !== null && listingPrice !== undefined && existing.listingPrice === null) {
        existing.listingPrice = listingPrice;
      }
      if (lastMessage !== null && lastMessage !== undefined) {
        existing.lastMessage = lastMessage;
        existing.lastMessageAt = new Date();
      }
      await existing.save();
      return normalizeConversationDoc(existing);
    }

    let conv = memoryConversations.find((c) => c.roomId === roomId);
    const now = new Date().toISOString();

    if (!conv) {
      conv = {
        roomId,
        type,
        participants: cleanParticipants,
        listingId,
        listingTitle,
        listingPrice,
        lastMessage: lastMessage || '',
        lastMessageAt: now,
        createdAt: now,
      };
      memoryConversations.unshift(conv);
    } else {
      cleanParticipants.forEach((p) => {
        const existingP = conv.participants.find(
          (ep) => (p.id && ep.id === p.id) || (p.email && ep.email === p.email)
        );
        if (!existingP) {
          conv.participants.push(p);
        } else if (p.uniqueId && !existingP.uniqueId) {
          existingP.uniqueId = p.uniqueId;
        }
      });
      if (type && !conv.type) conv.type = type;
      if (listingId && !conv.listingId) conv.listingId = listingId;
      if (listingTitle && !conv.listingTitle) conv.listingTitle = listingTitle;
      if (listingPrice !== null && listingPrice !== undefined && conv.listingPrice === null) {
        conv.listingPrice = listingPrice;
      }
      if (lastMessage !== null && lastMessage !== undefined) {
        conv.lastMessage = lastMessage;
        conv.lastMessageAt = now;
      }
    }
    return conv;
  },

  async getUserConversations(userId, userEmail = '') {
    const uid = userId ? userId.toString() : '';
    const email = userEmail ? userEmail.toLowerCase().trim() : '';

    if (getIsConnected()) {
      const or = [];
      if (uid) or.push({ 'participants.id': uid });
      if (email) or.push({ 'participants.email': email });
      if (or.length === 0) return [];
      const convs = await Conversation.find({ $or: or }).sort({ lastMessageAt: -1 }).limit(100);
      return convs.map(normalizeConversationDoc);
    }

    return memoryConversations
      .filter((c) =>
        c.participants.some(
          (p) => (uid && p.id === uid) || (email && (p.email || '').toLowerCase() === email)
        )
      )
      .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));
  },

  async getDirectMessages(roomId, { limit = 100 } = {}) {
    const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));

    if (getIsConnected()) {
      const docs = await ChatMessage.find({ roomId }).sort({ createdAt: -1 }).limit(safeLimit);
      return docs.reverse().map(normalizeMessageDoc);
    }

    return memoryChatMessages
      .filter((m) => m.roomId === roomId)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .slice(-safeLimit);
  },

  async addDirectMessage({
    roomId,
    listingId,
    listingTitle,
    listingPrice,
    type,
    participants = [],
    senderId,
    senderName,
    senderEmail,
    message,
  }) {
    const cleanMessage = message.toString().trim().slice(0, 2000);
    const cleanSenderId = senderId ? senderId.toString() : '';
    const cleanSenderName = senderName || 'Peer Student';
    const cleanSenderEmail = (senderEmail || '').toLowerCase().trim();

    let entry;
    if (getIsConnected()) {
      const doc = await ChatMessage.create({
        roomId,
        listingId: listingId ? listingId.toString() : null,
        senderId: cleanSenderId,
        senderName: cleanSenderName,
        senderEmail: cleanSenderEmail,
        message: cleanMessage,
      });
      entry = normalizeMessageDoc(doc);
    } else {
      entry = {
        id: `dm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        roomId,
        listingId: listingId || null,
        senderId: cleanSenderId,
        senderName: cleanSenderName,
        senderEmail: cleanSenderEmail,
        message: cleanMessage,
        timestamp: new Date().toISOString(),
      };
      memoryChatMessages.push(entry);
    }

    await this.upsertConversation({
      roomId,
      type: type || (listingId ? 'marketplace' : 'direct'),
      participants: [
        ...participants,
        { id: entry.senderId, name: entry.senderName, email: entry.senderEmail },
      ],
      listingId: listingId || null,
      listingTitle: listingTitle || '',
      listingPrice: listingPrice !== undefined ? listingPrice : null,
      lastMessage: entry.message,
    });

    return entry;
  },
};

module.exports = StoreService;
