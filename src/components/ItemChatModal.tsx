'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { chatAPI } from '@/lib/apiClient';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';
import { X, Send, ShieldCheck, MessageSquare } from 'lucide-react';

export interface ChatListing {
  _id: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  title: string;
  price: number;
  condition?: string;
  images?: string[];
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

interface ItemChatModalProps {
  listing: ChatListing;
  onClose: () => void;
  onProceedToHandshake: (listing: ChatListing) => void;
  initiating?: boolean;
}

const QUICK_MESSAGES = [
  'Hi! Is this item still available?',
  'Can we meet on campus to inspect it?',
  'Is the price slightly negotiable?',
];

export default function ItemChatModal({
  listing,
  onClose,
  onProceedToHandshake,
  initiating = false,
}: ItemChatModalProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Deterministic 1-on-1 room ID for this listing + buyer/seller pair
  const participantIds = [user?.id || 'guest', listing.sellerId || 'seller'].sort().join('_');
  const roomId = `dm_${listing._id}_${participantIds}`;

  useEffect(() => {
    const scrollToBottom = () => {
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    };

    // Register/load conversation metadata so it shows up in /messages inbox
    chatAPI
      .createConversation({
        roomId,
        peerId: listing.sellerId,
        peerName: listing.sellerName,
        peerEmail: listing.sellerEmail,
        type: 'marketplace',
        listingId: listing._id,
        listingTitle: listing.title,
        listingPrice: listing.price,
      })
      .catch(() => {});

    // Load persisted message history
    async function loadHistory() {
      try {
        setLoading(true);
        const res = await chatAPI.getMessages(roomId);
        setMessages(res.data?.data || []);
        scrollToBottom();
      } catch {
        setMessages([]);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();

    // Join real-time WebSocket 1-on-1 room
    const socket = getSocket();
    socket.emit('join_direct_chat', { roomId });

    const onReceive = (msg: DirectMessage) => {
      if (msg.roomId !== roomId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      scrollToBottom();
    };

    socket.on('receive_direct_message', onReceive);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      socket.off('receive_direct_message', onReceive);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [roomId, onClose]);

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setInput('');
    setSending(true);
    try {
      const socket = getSocket();
      const participants = [
        { id: user?.id || '', name: user?.fullName || 'Buyer', email: user?.email || '' },
        { id: listing.sellerId || '', name: listing.sellerName || 'Seller', email: listing.sellerEmail || '' },
      ];
      if (socket.connected) {
        socket.emit('send_direct_message', {
          roomId,
          listingId: listing._id,
          listingTitle: listing.title,
          listingPrice: listing.price,
          type: 'marketplace',
          participants,
          senderId: user?.id || '',
          senderName: user?.fullName || 'Buyer',
          senderEmail: user?.email || '',
          message: trimmed,
        });
      } else {
        // Fallback to REST if socket isn't connected
        const res = await chatAPI.sendMessage(roomId, {
          message: trimmed,
          listingId: listing._id,
          listingTitle: listing.title,
          listingPrice: listing.price,
          type: 'marketplace',
          participants,
        });
        const saved = res.data?.data;
        if (saved) setMessages((prev) => [...prev, saved]);
      }
    } catch {
      // Keep UI responsive
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendText(input);
  };

  const hasImage = listing.images && listing.images.length > 0 && listing.images[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'rgba(0, 18, 25, 0.72)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-lg h-[90dvh] sm:h-[82vh] max-h-[720px] flex flex-col overflow-hidden border border-[#0A9396]/25">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#001219] via-[#005F73] to-[#0A9396] px-4 sm:px-5 py-3.5 sm:py-4 text-white flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-[#E9D8A6]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">
                Chat with {listing.sellerName}
              </h2>
              <p className="text-[11px] text-[#94D2BD] truncate">
                1-on-1 Direct Message · Verified Peer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer shrink-0"
            aria-label="Close chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Item Summary Bar */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[#faf8f5] border-b border-gray-200 flex items-center justify-between gap-2 sm:gap-3 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            {hasImage ? (
              <img
                src={listing.images![0]}
                alt={listing.title}
                className="w-11 h-11 rounded-xl object-cover border border-gray-200 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#005F73]/10 text-[#005F73] text-xs font-black flex items-center justify-center shrink-0">
                ITEM
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#005F73] truncate">{listing.title}</p>
              <p className="text-xs font-black text-[#001219]">
                ₹{listing.price}
                {listing.condition ? (
                  <span className="ml-2 text-[10px] font-semibold text-gray-500">
                    {listing.condition}
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onProceedToHandshake(listing)}
            disabled={initiating}
            className="px-3 py-2 bg-[#005F73] hover:bg-[#0A9396] text-white text-[11px] font-bold rounded-xl transition flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{initiating ? 'Starting...' : 'Verify & Buy'}</span>
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
          {loading ? (
            <div className="h-full flex items-center justify-center text-xs text-gray-400">
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-3">
              <p className="text-xs font-bold text-[#005F73]">
                Start your 1-on-1 chat with {listing.sellerName}
              </p>
              <p className="text-[11px] text-gray-400 max-w-xs">
                Confirm item condition, negotiate price, and agree on a campus meetup spot before completing the purchase.
              </p>
              <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                {QUICK_MESSAGES.map((qm) => (
                  <button
                    key={qm}
                    type="button"
                    onClick={() => sendText(qm)}
                    className="text-[11px] font-semibold px-3 py-1.5 rounded-full bg-[#faf8f5] hover:bg-[#E9D8A6]/40 text-[#005F73] border border-[#0A9396]/30 transition cursor-pointer"
                  >
                    {qm}
                  </button>
                ))}
              </div>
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
                    className={`max-w-[85%] sm:max-w-[78%] px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-2xl text-xs leading-relaxed break-words ${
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

        {/* Footer link to full inbox */}
        <div className="px-4 py-1.5 bg-gray-50 border-t border-gray-100 text-right">
          <Link
            href={`/messages?room=${encodeURIComponent(roomId)}`}
            onClick={onClose}
            className="text-[11px] font-bold text-[#005F73] hover:underline"
          >
            Open in Messages Inbox →
          </Link>
        </div>

        {/* Message Input */}
        <form onSubmit={handleSubmit} className="p-2.5 sm:p-3 bg-gray-50 border-t border-gray-200 flex gap-2">
          <input
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Message ${listing.sellerName}...`}
            className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="px-3 sm:px-4 py-2.5 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
