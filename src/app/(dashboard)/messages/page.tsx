'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { chatAPI, skillsAPI, exchangeAPI, userAPI } from '@/lib/apiClient';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';
import {
  MessageSquare,
  Search,
  Send,
  Plus,
  ShoppingBag,
  Users,
  ShieldCheck,
  X,
  ArrowLeft,
  Fingerprint,
} from 'lucide-react';

interface Participant {
  id?: string;
  name?: string;
  email?: string;
  uniqueId?: string;
}

interface Conversation {
  roomId: string;
  type: 'marketplace' | 'direct';
  participants: Participant[];
  listingId?: string | null;
  listingTitle?: string;
  listingPrice?: number | null;
  lastMessage: string;
  lastMessageAt: string;
}

interface DirectMessage {
  id: string;
  roomId: string;
  listingId?: string | null;
  senderId: string;
  senderName: string;
  senderEmail: string;
  message: string;
  timestamp: string;
}

interface Peer {
  _id: string;
  uniqueId?: string;
  fullName: string;
  email?: string;
  collegeName?: string;
  department?: string;
  academicYear?: number;
  skillsOffered?: string[];
  isSelf?: boolean;
}

function MessagesContent() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRoom = searchParams.get('room');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<'all' | 'marketplace' | 'direct'>('all');
  const [search, setSearch] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [initiatingHandshake, setInitiatingHandshake] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(Boolean(initialRoom));

  // New DM Picker Modal
  const [showNewDM, setShowNewDM] = useState(false);
  const [newDMTab, setNewDMTab] = useState<'unique_id' | 'peers'>('unique_id');
  const [peers, setPeers] = useState<Peer[]>([]);
  const [peerSearch, setPeerSearch] = useState('');
  const [uniqueIdQuery, setUniqueIdQuery] = useState('');
  const [searchingById, setSearchingById] = useState(false);
  const [foundById, setFoundById] = useState<Peer | null>(null);
  const [uniqueIdError, setUniqueIdError] = useState('');

  const endRef = useRef<HTMLDivElement>(null);

  const getCounterpart = (conv: Conversation): Participant => {
    const other = conv.participants.find(
      (p) =>
        (user?.id && p.id && p.id !== user.id) ||
        (user?.email && p.email && p.email.toLowerCase() !== user.email.toLowerCase())
    );
    return other || conv.participants[0] || { name: 'Campus Peer' };
  };

  const fetchConversations = async (selectRoomId?: string | null) => {
    try {
      setLoadingConvs(true);
      const res = await chatAPI.getConversations();
      const list: Conversation[] = res.data?.data || [];
      setConversations(list);

      if (selectRoomId) {
        const found = list.find((c) => c.roomId === selectRoomId);
        if (found) {
          setActiveConv(found);
          setMobileShowThread(true);
          return;
        }
      }
      if (!activeConv && list.length > 0) {
        setActiveConv(list[0]);
      }
    } catch (err) {
      console.error('Failed to load conversations', err);
    } finally {
      setLoadingConvs(false);
    }
  };

  useEffect(() => {
    fetchConversations(initialRoom);
  }, [initialRoom]);

  // Load messages and join socket room whenever activeConv changes
  useEffect(() => {
    if (!activeConv) {
      setMessages([]);
      return;
    }

    const roomId = activeConv.roomId;
    const scrollToBottom = () => {
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    };

    async function loadMessages() {
      try {
        setLoadingMsgs(true);
        const res = await chatAPI.getMessages(roomId);
        setMessages(res.data?.data || []);
        scrollToBottom();
      } catch {
        setMessages([]);
      } finally {
        setLoadingMsgs(false);
      }
    }
    loadMessages();

    const socket = getSocket();
    socket.emit('join_direct_chat', { roomId });

    const onReceive = (msg: DirectMessage) => {
      // Update conversation preview in sidebar
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.roomId === msg.roomId
            ? { ...c, lastMessage: msg.message, lastMessageAt: msg.timestamp }
            : c
        );
        return [...updated].sort(
          (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
        );
      });

      if (msg.roomId === roomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        scrollToBottom();
      }
    };

    socket.on('receive_direct_message', onReceive);
    return () => {
      socket.off('receive_direct_message', onReceive);
    };
  }, [activeConv?.roomId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeConv) return;
    const text = input.trim();
    setInput('');

    const payload = {
      roomId: activeConv.roomId,
      listingId: activeConv.listingId || null,
      listingTitle: activeConv.listingTitle || '',
      listingPrice: activeConv.listingPrice ?? null,
      type: activeConv.type,
      participants: activeConv.participants,
      senderId: user?.id || '',
      senderName: user?.fullName || 'Student',
      senderEmail: user?.email || '',
      message: text,
    };

    const socket = getSocket();
    if (socket.connected) {
      socket.emit('send_direct_message', payload);
    } else {
      try {
        const res = await chatAPI.sendMessage(activeConv.roomId, {
          message: text,
          listingId: activeConv.listingId || null,
          listingTitle: activeConv.listingTitle || '',
          listingPrice: activeConv.listingPrice ?? null,
          type: activeConv.type,
          participants: activeConv.participants,
        });
        const saved = res.data?.data;
        if (saved) {
          setMessages((prev) => [...prev, saved]);
          setConversations((prev) =>
            prev.map((c) =>
              c.roomId === activeConv.roomId
                ? { ...c, lastMessage: saved.message, lastMessageAt: saved.timestamp }
                : c
            )
          );
        }
      } catch (err) {
        console.error('Send error', err);
      }
    }
  };

  const openNewDMModal = async (defaultTab: 'unique_id' | 'peers' = 'unique_id') => {
    setNewDMTab(defaultTab);
    setUniqueIdError('');
    setFoundById(null);
    setShowNewDM(true);
    try {
      const res = await skillsAPI.matchPeers({});
      const list: Peer[] = (res.data?.data || []).filter(
        (p: Peer) => p._id !== user?.id && (!p.email || p.email !== user?.email)
      );
      setPeers(list);
    } catch {
      setPeers([]);
    }
  };

  const handleSearchByUniqueId = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = uniqueIdQuery.trim().toUpperCase();
    if (!trimmed) {
      setUniqueIdError('Please enter a Unique ID (e.g. CC-7K4M9P).');
      setFoundById(null);
      return;
    }

    try {
      setSearchingById(true);
      setUniqueIdError('');
      setFoundById(null);
      const res = await userAPI.findByUniqueId(trimmed);
      const match = res.data?.data;
      if (match) {
        setFoundById({
          ...match,
          _id: match._id || match.id,
        });
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        `No user found with Unique ID "${trimmed}".`;
      setUniqueIdError(msg);
    } finally {
      setSearchingById(false);
    }
  };

  const startDirectChatWithPeer = async (peer: Peer) => {
    try {
      const res = await chatAPI.createConversation({
        peerId: peer._id,
        peerName: peer.fullName,
        peerEmail: peer.email || '',
        peerUniqueId: peer.uniqueId || '',
        type: 'direct',
      });
      const conv: Conversation = res.data?.data;
      if (conv) {
        setShowNewDM(false);
        setUniqueIdQuery('');
        setFoundById(null);
        setUniqueIdError('');
        setConversations((prev) =>
          prev.some((c) => c.roomId === conv.roomId) ? prev : [conv, ...prev]
        );
        setActiveConv(conv);
        setMobileShowThread(true);
      }
    } catch (err) {
      console.error('Failed to start DM', err);
    }
  };

  const handleProceedToHandshake = async () => {
    if (!activeConv?.listingId) return;
    try {
      setInitiatingHandshake(true);
      const res = await exchangeAPI.initiate({
        listingId: activeConv.listingId,
      });
      if (res.data?.data) {
        localStorage.setItem('active_handshake', JSON.stringify(res.data.data));
        router.push('/handshake');
      }
    } catch (err) {
      console.error('Failed to start handshake', err);
    } finally {
      setInitiatingHandshake(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const matchesFilter = filter === 'all' || c.type === filter;
    const other = getCounterpart(c);
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (other.name || '').toLowerCase().includes(q) ||
      (c.listingTitle || '').toLowerCase().includes(q) ||
      (c.lastMessage || '').toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const filteredPeers = peers.filter((p) => {
    const q = peerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      (p.department || '').toLowerCase().includes(q) ||
      (p.skillsOffered || []).some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#005F73] tracking-tight">
            Messages &amp; Direct Chats
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] mt-1 font-medium">
            Message mentors, peers, and check seller replies on marketplace items in real time.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => openNewDMModal('unique_id')}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-[#E9D8A6] hover:bg-[#E9D8A6]/80 text-[#001219] text-xs font-bold rounded-2xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Fingerprint className="w-4 h-4" />
            <span>Find by ID</span>
          </button>
          <button
            type="button"
            onClick={() => openNewDMModal('peers')}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-2xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Message</span>
          </button>
        </div>
      </div>

      {/* Split Inbox (Master-detail toggle on mobile/tablet, side-by-side on lg+) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 h-[calc(100dvh-250px)] min-h-[440px] max-h-[820px]">
        {/* Left: Conversation List */}
        <div
          className={`lg:col-span-1 bg-white rounded-2xl sm:rounded-3xl border border-gray-200 shadow-xs flex-col overflow-hidden min-h-0 ${
            mobileShowThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-gray-100 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats or items..."
                className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0A9396]"
              />
            </div>

            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl text-[11px] font-bold">
              {([
                { id: 'all', label: 'All' },
                { id: 'marketplace', label: 'Marketplace' },
                { id: 'direct', label: 'Mentors/Peers' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white text-[#005F73] shadow-xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {loadingConvs ? (
              <div className="p-6 text-center text-xs text-gray-400">Loading conversations...</div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-gray-300 mx-auto" />
                <p className="text-xs font-bold text-gray-600">No messages yet</p>
                <p className="text-[11px] text-gray-400">
                  Click <strong>Buy Now</strong> on a marketplace item or start a DM with a mentor/peer.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <Link
                    href="/marketplace"
                    className="px-3 py-1.5 bg-[#005F73] text-white text-[11px] font-bold rounded-lg"
                  >
                    Marketplace
                  </Link>
                  <button
                    type="button"
                    onClick={() => openNewDMModal('unique_id')}
                    className="px-3 py-1.5 bg-[#E9D8A6] text-[#001219] text-[11px] font-bold rounded-lg cursor-pointer"
                  >
                    Find by ID
                  </button>
                </div>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const other = getCounterpart(conv);
                const isSelected = activeConv?.roomId === conv.roomId;
                const isMarketplace = conv.type === 'marketplace';
                return (
                  <button
                    key={conv.roomId}
                    type="button"
                    onClick={() => {
                      setActiveConv(conv);
                      setMobileShowThread(true);
                    }}
                    className={`w-full text-left p-3.5 transition cursor-pointer flex items-start gap-3 ${
                      isSelected ? 'bg-[#005F73]/8 border-l-4 border-[#005F73]' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                        isMarketplace
                          ? 'bg-[#E9D8A6] text-[#001219]'
                          : 'bg-[#005F73] text-white'
                      }`}
                    >
                      {(other.name || 'P')[0].toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#001219] truncate">
                          {other.name || 'Campus Peer'}
                        </span>
                        <span className="text-[10px] text-gray-400 shrink-0">
                          {conv.lastMessageAt
                            ? new Date(conv.lastMessageAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>

                      {isMarketplace && conv.listingTitle && (
                        <div className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-[#0A9396] truncate">
                          <ShoppingBag className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {conv.listingTitle}
                            {conv.listingPrice !== null && conv.listingPrice !== undefined
                              ? ` · ₹${conv.listingPrice}`
                              : ''}
                          </span>
                        </div>
                      )}

                      <p className="text-[11px] text-gray-500 truncate mt-0.5">
                        {conv.lastMessage || 'No messages yet — say hi!'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat Thread */}
        <div
          className={`lg:col-span-2 bg-white rounded-2xl sm:rounded-3xl border border-gray-200 shadow-xs flex-col overflow-hidden min-h-0 ${
            mobileShowThread ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeConv ? (
            <>
              {/* Thread Header */}
              <div className="px-3.5 sm:px-5 py-3 sm:py-4 border-b border-gray-200 bg-[#faf8f5] flex items-center justify-between gap-2 sm:gap-3 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="lg:hidden w-8 h-8 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-[#005F73] hover:bg-gray-100 transition cursor-pointer shrink-0"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#005F73] text-white font-black flex items-center justify-center shrink-0">
                    {(getCounterpart(activeConv).name || 'P')[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-extrabold text-[#005F73] truncate">
                        {getCounterpart(activeConv).name || 'Campus Peer'}
                      </h2>
                      {getCounterpart(activeConv).uniqueId && (
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#005F73]/10 text-[#005F73] border border-[#005F73]/20 shrink-0">
                          {getCounterpart(activeConv).uniqueId}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 truncate flex items-center gap-1">
                      {activeConv.type === 'marketplace' ? (
                        <>
                          <ShoppingBag className="w-3 h-3 text-[#0A9396]" />
                          <span>
                            {activeConv.listingTitle || 'Marketplace Enquiry'}
                            {activeConv.listingPrice !== null && activeConv.listingPrice !== undefined
                              ? ` · ₹${activeConv.listingPrice}`
                              : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <Users className="w-3 h-3 text-[#0A9396]" />
                          <span>Direct Mentor / Peer Message</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {activeConv.type === 'marketplace' && activeConv.listingId && (
                  <button
                    type="button"
                    onClick={handleProceedToHandshake}
                    disabled={initiatingHandshake}
                    className="px-3.5 py-2 bg-[#005F73] hover:bg-[#0A9396] text-white text-[11px] font-bold rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{initiatingHandshake ? 'Starting...' : 'Verify & Buy'}</span>
                  </button>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3">
                {loadingMsgs ? (
                  <div className="h-full flex items-center justify-center text-xs text-gray-400">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-gray-400 space-y-1">
                    <MessageSquare className="w-8 h-8 text-gray-200" />
                    <p className="font-semibold text-gray-500">No messages in this chat yet.</p>
                    <p>Send a message below to start the conversation.</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe =
                      (user?.id && m.senderId === user.id) ||
                      (user?.email && m.senderEmail === user.email);
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] text-gray-400 px-1 mb-0.5">
                          {isMe ? 'You' : m.senderName} ·{' '}
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <div
                          className={`max-w-[85%] sm:max-w-[75%] px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs leading-relaxed break-words ${
                            isMe
                              ? 'bg-[#005F73] text-white rounded-br-none'
                              : 'bg-gray-100 text-[#001219] rounded-bl-none'
                          }`}
                        >
                          {m.message}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Input */}
              <form
                onSubmit={handleSend}
                className="p-2.5 sm:p-3.5 bg-gray-50 border-t border-gray-200 flex gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="px-3 sm:px-4 py-2.5 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400 space-y-2">
              <MessageSquare className="w-10 h-10 text-gray-200" />
              <p className="text-sm font-bold text-gray-600">Select a conversation</p>
              <p className="text-xs max-w-xs">
                Pick a thread on the left to view replies, or start a new DM with a mentor or peer.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* New DM Modal */}
      {showNewDM && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
          style={{ backgroundColor: 'rgba(0, 18, 25, 0.72)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowNewDM(false); }}
        >
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden border border-[#0A9396]/25">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#005F73]">
                Start a Direct Message
              </h2>
              <button
                type="button"
                onClick={() => setShowNewDM(false)}
                className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-3 pb-2 border-b border-gray-100">
              <div className="flex gap-1 bg-gray-100 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setNewDMTab('unique_id')}
                  className={`flex-1 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    newDMTab === 'unique_id'
                      ? 'bg-white text-[#005F73] shadow-xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  <span>By Unique ID</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewDMTab('peers')}
                  className={`flex-1 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    newDMTab === 'peers'
                      ? 'bg-white text-[#005F73] shadow-xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>College Peers</span>
                </button>
              </div>
            </div>

            {newDMTab === 'unique_id' ? (
              <div className="p-4 space-y-4 overflow-y-auto flex-1">
                <p className="text-xs text-gray-500">
                  Enter any student&apos;s Unique ID (like <span className="font-mono font-bold text-[#005F73]">CC-7K4M9P</span>) to message them directly — even across colleges.
                </p>

                <form onSubmit={handleSearchByUniqueId} className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={uniqueIdQuery}
                    onChange={(e) => {
                      setUniqueIdQuery(e.target.value.toUpperCase());
                      setUniqueIdError('');
                    }}
                    placeholder="e.g. CC-7K4M9P"
                    className="flex-1 min-w-0 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono uppercase tracking-wider outline-none focus:border-[#0A9396]"
                  />
                  <button
                    type="submit"
                    disabled={searchingById || !uniqueIdQuery.trim()}
                    className="px-4 py-2.5 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {searchingById ? 'Searching...' : 'Search'}
                  </button>
                </form>

                {uniqueIdError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-[#BB3E03]">
                    {uniqueIdError}
                  </div>
                )}

                {foundById && (
                  <div className="p-4 bg-[#faf8f5] border border-[#0A9396]/30 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[#005F73] text-white font-black flex items-center justify-center shrink-0">
                        {foundById.fullName[0]?.toUpperCase() || 'P'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-extrabold text-[#001219] truncate">
                            {foundById.fullName}
                          </p>
                          {foundById.uniqueId && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-gray-200 text-[#005F73]">
                              {foundById.uniqueId}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 truncate">
                          {foundById.collegeName || 'CampusConnect Student'}
                        </p>
                        {foundById.department && (
                          <p className="text-[10px] text-gray-400 truncate">
                            {foundById.department}
                            {foundById.academicYear ? ` · Year ${foundById.academicYear}` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    {foundById.isSelf || foundById._id === user?.id ? (
                      <span className="text-[11px] font-bold text-gray-400 shrink-0">
                        That&apos;s you
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startDirectChatWithPeer(foundById)}
                        className="px-3.5 py-2 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
                      >
                        Message →
                      </button>
                    )}
                  </div>
                )}

                {user?.uniqueId && (
                  <div className="pt-2 border-t border-gray-100 text-[11px] text-gray-400 text-center">
                    Your Unique ID: <span className="font-mono font-bold text-[#005F73]">{user.uniqueId}</span>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="p-4 border-b border-gray-100">
                  <input
                    type="text"
                    autoFocus
                    value={peerSearch}
                    onChange={(e) => setPeerSearch(e.target.value)}
                    placeholder="Search mentors or peers by name, dept, or skill..."
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0A9396]"
                  />
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                  {filteredPeers.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-400">
                      No matching mentors or peers found.
                    </div>
                  ) : (
                    filteredPeers.map((peer) => (
                      <button
                        key={peer._id}
                        type="button"
                        onClick={() => startDirectChatWithPeer(peer)}
                        className="w-full text-left p-4 hover:bg-[#faf8f5] transition flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#005F73] text-white font-black flex items-center justify-center shrink-0">
                            {peer.fullName[0]?.toUpperCase() || 'P'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#001219] truncate">
                              {peer.fullName}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {peer.department || 'Student'}
                              {peer.academicYear ? ` · Year ${peer.academicYear}` : ''}
                              {peer.uniqueId ? ` · ${peer.uniqueId}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-[#005F73] shrink-0">
                          Message →
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-sm text-gray-400">Loading messages...</div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
