'use client';
import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { exchangeAPI, ratingsAPI } from '@/lib/apiClient';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';
import {
  ShieldCheck,
  QrCode,
  KeyRound,
  Camera,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Copy,
  Check,
  MapPin,
  Star,
} from 'lucide-react';

interface ActiveTransaction {
  transactionId: string;
  listingId?: string;
  listingTitle: string;
  price: number;
  otp?: string;
  qrPayload?: string;
  sellerId?: string;
  sellerName?: string;
  buyerId?: string;
  buyerName?: string;
  role?: 'buyer' | 'seller';
  collegeName?: string;
  locationName?: string;
  condition?: string;
  expiresInSeconds?: number;
  hashSignature?: string;
}

export default function HandshakePage() {
  const { user, refreshUser } = useAuth();

  // Role toggle: 'buyer' verifies & enters OTP / scans QR; 'seller' presents OTP & QR
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [activeTx, setActiveTx] = useState<ActiveTransaction | null>(null);
  const [loaded, setLoaded] = useState(false);

  // 6-digit individual box OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const digitInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // QR Scanner Modal
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerSimulating, setScannerSimulating] = useState(false);

  // Verification & Status
  const [verifying, setVerifying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes TTL
  const [copiedOtp, setCopiedOtp] = useState(false);

  // Post-handshake rating state
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Punctual', 'Exact Item Condition']);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [ratingSuccessMsg, setRatingSuccessMsg] = useState('');

  const quickReviewTags = [
    'Punctual',
    'Exact Item Condition',
    'Friendly Peer',
    'Smooth Exchange',
    'Great Communication',
  ];

  useEffect(() => {
    let mounted = true;
    const applyTransaction = (tx: ActiveTransaction) => {
      const resolvedRole: 'buyer' | 'seller' =
        tx.role || (tx.sellerId && user?.id && tx.sellerId === user.id ? 'seller' : 'buyer');
      const normalized: ActiveTransaction = {
        ...tx,
        price: Number(tx.price) || 0,
        sellerName: tx.sellerName || 'Seller',
        buyerName: tx.buyerName || 'Buyer',
        collegeName: tx.collegeName || user?.collegeName || '',
        locationName: tx.locationName || 'On Campus',
        condition: tx.condition || 'Good',
        role: resolvedRole,
        hashSignature: tx.hashSignature || '',
      };
      setActiveTx(normalized);
      setRole(resolvedRole);
      if (typeof tx.expiresInSeconds === 'number') {
        setTimeLeft(Math.max(0, tx.expiresInSeconds));
      }
      localStorage.setItem('active_handshake', JSON.stringify(normalized));
    };

    const loadActive = async () => {
      try {
        const res = await exchangeAPI.getActive();
        if (!mounted) return;
        const list = (res.data?.data || []) as ActiveTransaction[];
        if (list.length > 0) {
          applyTransaction(list[0]);
          setLoaded(true);
          return;
        }
        // No active pending handshake on server — clear any stale localStorage copy
        localStorage.removeItem('active_handshake');
        setActiveTx(null);
      } catch {
        // Offline / temporary fallback to localStorage
        const saved = localStorage.getItem('active_handshake');
        if (saved && mounted) {
          try {
            const parsed = JSON.parse(saved);
            const isWrongUser =
              parsed?.buyerId &&
              user?.id &&
              parsed.buyerId !== user.id &&
              parsed.sellerId !== user.id;
            if (!isWrongUser && parsed?.transactionId) {
              applyTransaction(parsed);
            } else {
              localStorage.removeItem('active_handshake');
            }
          } catch {
            localStorage.removeItem('active_handshake');
          }
        }
      } finally {
        if (mounted) setLoaded(true);
      }
    };

    loadActive();

    const socket = getSocket();
    const onInitiated = (tx: ActiveTransaction) => {
      if (!mounted || !tx?.transactionId) return;
      setIsSuccess(false);
      setStatusMessage(null);
      setOtpDigits(['', '', '', '', '', '']);
      applyTransaction(tx);
    };
    const onCompleted = (data: { status?: string; transactionId?: string; message?: string }) => {
      if (!mounted) return;
      if (data?.status === 'verified' || data?.transactionId) {
        setIsSuccess(true);
        setStatusMessage(data.message || 'Handshake verified! Purchase complete.');
        localStorage.removeItem('active_handshake');
        refreshUser();
      }
    };
    const onCancelled = (data: { transactionId?: string }) => {
      if (!mounted) return;
      setActiveTx((prev) => {
        if (prev && prev.transactionId === data?.transactionId) {
          localStorage.removeItem('active_handshake');
          setStatusMessage('This handshake was cancelled.');
          return null;
        }
        return prev;
      });
    };

    socket.on('handshake_initiated', onInitiated);
    socket.on('handshake_result', onCompleted);
    socket.on('transaction_completed', onCompleted);
    socket.on('transaction_cancelled', onCancelled);

    return () => {
      mounted = false;
      socket.off('handshake_initiated', onInitiated);
      socket.off('handshake_result', onCompleted);
      socket.off('transaction_completed', onCompleted);
      socket.off('transaction_cancelled', onCancelled);
    };
  }, [user?.id, user?.collegeName, refreshUser]);

  // Join dedicated transaction room for instant sync
  useEffect(() => {
    if (!activeTx?.transactionId) return;
    const socket = getSocket();
    socket.emit('join_transaction_room', { transactionId: activeTx.transactionId });
  }, [activeTx?.transactionId]);

  // 15-minute TTL countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // OTP Box inputs handler
  const handleDigitChange = (index: number, value: string) => {
    const cleanVal = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = cleanVal;
    setOtpDigits(newDigits);

    // Auto-advance to next input
    if (cleanVal && index < 5) {
      digitInputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      digitInputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newDigits = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pasted[i] || '';
    }
    setOtpDigits(newDigits);
    const lastFilled = Math.min(pasted.length, 5);
    digitInputRefs.current[lastFilled]?.focus();
  };

  const currentEnteredOtp = otpDigits.join('');

  const executeVerification = async (otpCode: string) => {
    if (!otpCode || otpCode.length < 6) return;
    try {
      setVerifying(true);
      setStatusMessage(null);

      const res = await exchangeAPI.verify({
        transactionId: activeTx?.transactionId || '',
        otp: otpCode.trim(),
      });

      if (res.data?.success) {
        setIsSuccess(true);
        setStatusMessage(
          'Cryptographic handshake verified! TimingSafeEqual authenticated. Purchase complete.'
        );
        await refreshUser();

        // Broadcast over Socket.io
        const socket = getSocket();
        socket.emit('verify_handshake_qr', {
          transactionId: activeTx?.transactionId,
          otp: otpCode.trim(),
        });
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Verification failed. Invalid 6-digit one-time cryptographic code.';
      setStatusMessage(msg);
      setIsSuccess(false);
    } finally {
      setVerifying(false);
    }
  };

  const handleManualVerify = (e: React.FormEvent) => {
    e.preventDefault();
    executeVerification(currentEnteredOtp);
  };

  const handleSimulateScan = () => {
    setScannerSimulating(true);
    setTimeout(() => {
      setScannerSimulating(false);
      setIsScannerOpen(false);
      if (activeTx?.otp) {
        setOtpDigits(activeTx.otp.split(''));
        executeVerification(activeTx.otp);
      } else {
        setStatusMessage('Ask the seller to open their Handshake page and read out the 6-digit code shown there.');
      }
    }, 900);
  };

  const copySellerOtp = () => {
    if (!activeTx?.otp) return;
    navigator.clipboard.writeText(activeTx.otp);
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTx) return;

    const revieweeId =
      activeTx.sellerId && activeTx.sellerId !== user?.id
        ? activeTx.sellerId
        : activeTx.buyerId && activeTx.buyerId !== user?.id
        ? activeTx.buyerId
        : '';

    if (!revieweeId) {
      alert('Could not determine the peer to review for this exchange.');
      return;
    }

    const fullFeedback = [
      selectedTags.join(', '),
      ratingFeedback.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    try {
      setRatingLoading(true);
      const res = await ratingsAPI.submit({
        transactionId: activeTx.transactionId,
        revieweeId,
        stars: ratingStars,
        feedback: fullFeedback || 'Prompt and smooth campus meetup!',
      });

      setRatingSubmitted(true);
      setRatingSuccessMsg(res.data?.message || 'Thank you! Your peer rating has been recorded.');
      await refreshUser();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to submit review.';
      alert(msg);
    } finally {
      setRatingLoading(false);
    }
  };

  const handleCancelHandshake = async () => {
    if (activeTx?.transactionId) {
      try {
        await exchangeAPI.cancel({ transactionId: activeTx.transactionId });
      } catch {
        // Ignore if already expired/cancelled on server
      }
    }
    localStorage.removeItem('active_handshake');
    setActiveTx(null);
    setOtpDigits(['', '', '', '', '', '']);
    setStatusMessage(null);
    setIsSuccess(false);
  };

  const ttlProgress = Math.max(0, Math.min(100, (timeLeft / 900) * 100));

  if (!loaded) {
    return (
      <div className="py-20 text-center text-sm text-gray-400">Loading handshake status...</div>
    );
  }

  if (!activeTx) {
    return (
      <div className="max-w-xl mx-auto py-8 sm:py-16">
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200 p-6 sm:p-8 text-center shadow-xs space-y-4">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#005F73]/10 text-[#005F73] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#005F73]">No Active Handshake</h1>
          <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
            You don&apos;t have any ongoing trade right now. Start a purchase from the Marketplace and chat with the seller — your verification code will appear here once you click <strong>Verify &amp; Buy</strong>.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 pt-2">
            <Link
              href="/marketplace"
              className="px-5 py-2.5 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-xl transition"
            >
              Browse Marketplace
            </Link>
            <Link
              href="/messages"
              className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-[#001219] text-xs font-bold rounded-xl transition"
            >
              Open Messages
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0A9396]/10 text-[#005F73] text-[11px] sm:text-xs font-bold border border-[#0A9396]/20">
          <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A9396] shrink-0" />
          <span>Zero-Trust Physical Meetup Protocol</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#005F73] tracking-tight">
          Secure Handshake Verification
        </h1>
        <p className="text-xs sm:text-sm text-[#334155] max-w-lg mx-auto">
          Dual-verification exchange protocol. Synchronize peer identities at physical meetup locations with zero risk of transaction fraud.
        </p>
      </div>

      {/* Role Toggle Switcher */}
      {!isSuccess && (
        <div className="bg-white p-1.5 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row gap-1 sm:gap-0 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setRole('buyer')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              role === 'buyer'
                ? 'bg-[#005F73] text-white shadow-sm'
                : 'text-gray-600 hover:text-[#005F73]'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>I Am The Buyer (Verify)</span>
          </button>
          <button
            type="button"
            onClick={() => setRole('seller')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              role === 'seller'
                ? 'bg-[#0A9396] text-white shadow-sm'
                : 'text-gray-600 hover:text-[#0A9396]'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>I Am The Seller (Show Code)</span>
          </button>
        </div>
      )}

      {/* Active Exchange Details Header Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200 p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#faf8f5] text-[#005F73] border border-[#0A9396]/30 break-all">
                {activeTx?.transactionId}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                ● Awaiting In-Person Verification
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 break-words">{activeTx?.listingTitle}</h2>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-4 flex-wrap shrink-0">
            <div className="text-left sm:text-right">
              <span className="text-[11px] text-gray-500 font-semibold block uppercase tracking-wider">
                Settlement Value
              </span>
              <span className="text-2xl font-black text-[#005F73]">
                ₹{activeTx?.price || 0}
              </span>
            </div>
            {!isSuccess && (
              <button
                type="button"
                onClick={handleCancelHandshake}
                className="px-3 py-1.5 text-[11px] font-bold text-[#BB3E03] bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition cursor-pointer"
              >
                Cancel Trade
              </button>
            )}
          </div>
        </div>

        {/* Location & Peer Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="text-gray-500 font-medium block">Designated Meetup:</span>
            <p className="font-bold text-gray-900 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-[#BB3E03]" />
              <span className="truncate">{activeTx?.locationName}</span>
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="text-gray-500 font-medium block">Counterparty:</span>
            <p className="font-bold text-gray-900 mt-0.5 truncate">{activeTx?.sellerName}</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <span className="text-gray-500 font-medium block">Declared Condition:</span>
            <p className="font-bold text-[#005F73] mt-0.5">{activeTx?.condition}</p>
          </div>
        </div>

        {/* Dynamic TTL Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-bold text-gray-700">
              <Clock className="w-3.5 h-3.5 text-[#0A9396]" />
              <span>Cryptographic Session TTL</span>
            </span>
            <span
              className={`font-mono font-extrabold ${
                timeLeft < 180 ? 'text-[#BB3E03]' : 'text-[#005F73]'
              }`}
            >
              {formatTimer(timeLeft)} remaining
            </span>
          </div>
          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-1000 ${
                timeLeft < 180
                  ? 'bg-[#BB3E03]'
                  : timeLeft < 360
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-[#005F73] to-[#0A9396]'
              }`}
              style={{ width: `${ttlProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Main Exchange Interaction Box ───────────────────────────── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200 p-4 sm:p-6 md:p-8 shadow-sm">
        {/* 1. SUCCESS STATE WITH CELEBRATION & RATING */}
        {isSuccess ? (
          <div className="py-4 sm:py-6 space-y-6 animate-in fade-in">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12 text-emerald-600" />
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 tracking-tight">
                Exchange Verified & Settled!
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto">{statusMessage}</p>

              {/* Purchase Confirmed Badge */}
              <div className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-2xl bg-gradient-to-r from-[#E9D8A6] to-[#faf8f5] text-[#005F73] font-black text-xs sm:text-sm border border-[#0A9396]/30 shadow-xs">
                <Sparkles className="w-4 h-4 text-[#BB3E03]" />
                <span>Purchase Verified · ₹{activeTx?.price || 0}</span>
              </div>
            </div>

            {/* Cryptographic Digital Receipt */}
            <div className="p-3.5 sm:p-4 bg-gray-50 rounded-2xl border border-gray-200 text-[11px] sm:text-xs font-mono space-y-2 sm:space-y-1.5 text-gray-600">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-2">
                <span>DIGITAL TRANSACTION HASH:</span>
                <span className="font-bold text-gray-900 break-all sm:truncate sm:max-w-[240px]">
                  {activeTx?.hashSignature}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-2">
                <span>VERIFICATION ALGORITHM:</span>
                <span className="font-bold text-emerald-700">crypto.timingSafeEqual (Constant-Time)</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-2">
                <span>TIMESTAMP:</span>
                <span className="font-bold text-gray-900">{new Date().toLocaleString()}</span>
              </div>
            </div>

            {/* Peer Rating Form */}
            {!ratingSubmitted ? (
              <form
                onSubmit={handleRatingSubmit}
                className="p-6 bg-[#faf8f5] border border-[#0A9396]/30 rounded-2xl space-y-5"
              >
                <div className="text-center space-y-1">
                  <h3 className="text-base font-extrabold text-[#005F73]">
                    Rate Your Peer
                  </h3>
                  <p className="text-xs text-gray-600">
                    How was the handoff? Your feedback keeps the campus community trusted.
                  </p>
                </div>

                {/* Interactive Star Picker */}
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(star)}
                      className="p-1 transition transform hover:scale-125 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= ratingStars
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                {/* Quick Tag Pills */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#334155] text-center">
                    Quick Peer Endorsements
                  </label>
                  <div className="flex flex-wrap justify-center gap-2">
                    {quickReviewTags.map((tag) => {
                      const isSel = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`text-xs px-3 py-1 rounded-full font-bold transition cursor-pointer border ${
                            isSel
                              ? 'bg-[#005F73] text-white border-[#005F73]'
                              : 'bg-white text-gray-700 border-gray-200 hover:border-[#0A9396]'
                          }`}
                        >
                          {isSel ? '✓ ' : '+ '}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <textarea
                    rows={2}
                    value={ratingFeedback}
                    onChange={(e) => setRatingFeedback(e.target.value)}
                    placeholder="e.g. On-time meetup at Central Library Pod 3. Book was clean and exactly as described!"
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#005F73] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={ratingLoading}
                  className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-bold text-xs rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {ratingLoading ? 'Submitting Review...' : 'Submit Rating →'}
                </button>
              </form>
            ) : (
              <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                <span className="text-3xl">Congrats!</span>
                <p className="text-sm font-bold text-emerald-800">{ratingSuccessMsg}</p>
                <span className="text-xs text-gray-600 block">
                  Your review helps keep the campus marketplace trustworthy.
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-3 justify-center pt-2">
              <Link
                href="/marketplace"
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-[#334155] text-xs font-bold rounded-xl transition"
              >
                ← Back to Marketplace
              </Link>
              <Link
                href="/dashboard"
                className="px-5 py-2.5 bg-[#005F73] text-white text-xs font-bold rounded-xl hover:bg-[#0A9396] transition shadow-xs"
              >
                Go to Dashboard →
              </Link>
            </div>
          </div>
        ) : role === 'buyer' ? (
          /* 2. BUYER MODE: 6-BOX OTP INPUT & CAMERA SCANNER */
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-[#005F73]">
                Buyer Verification Station
              </h3>
              <p className="text-xs text-gray-500">
                Ask the seller to show their 6-digit code or QR code on their screen, then authenticate below.
              </p>
            </div>

            {/* Quick Scanner Action Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-50 hover:bg-gray-100 text-[#005F73] text-xs font-bold rounded-2xl border-2 border-dashed border-[#0A9396]/40 hover:border-[#005F73] transition cursor-pointer shadow-xs"
              >
                <Camera className="w-4 h-4 text-[#0A9396]" />
                <span>Open Instant QR Code Scanner</span>
              </button>
            </div>

            <div className="relative flex items-center justify-center my-2">
              <div className="border-t border-gray-200 w-full" />
              <span className="bg-white px-3 text-xs font-semibold text-gray-400 absolute">
                OR ENTER 6-DIGIT CODE MANUALLY
              </span>
            </div>

            {/* Modern 6-Box Discrete OTP Input */}
            <form onSubmit={handleManualVerify} className="space-y-6">
              <div className="flex justify-center gap-1.5 sm:gap-3" onPaste={handlePaste}>
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      digitInputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="w-10 h-12 sm:w-14 sm:h-16 text-center font-mono text-xl sm:text-3xl font-extrabold bg-gray-50 border-2 border-gray-300 focus:border-[#005F73] focus:bg-white rounded-xl sm:rounded-2xl outline-none transition-all shadow-inner focus:ring-4 focus:ring-[#0A9396]/20"
                    placeholder="•"
                  />
                ))}
              </div>

              {/* Status or Error Message */}
              {statusMessage && (
                <div
                  className={`p-3.5 rounded-2xl text-xs text-center font-bold flex items-center justify-center gap-2 ${
                    isSuccess
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="submit"
                  disabled={verifying || currentEnteredOtp.length < 6}
                  className="flex-1 py-3.5 px-6 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold text-sm rounded-2xl transition shadow-md disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {verifying ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying Cryptographic Seal...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify Meetup & Confirm Purchase (₹{activeTx?.price || 0})</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* 3. SELLER MODE: LARGE DISPLAY OF OTP & EPHEMERAL QR CODE */
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-[#0A9396]">
                Seller Presentation Screen
              </h3>
              <p className="text-xs text-gray-500">
                Present this screen to the buyer in person. They will scan your QR code or type your 6-digit code.
              </p>
            </div>

            {activeTx?.otp ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* QR Code Container */}
                <div className="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-2xl border-2 border-dashed border-[#0A9396]/40">
                  <span className="text-xs font-bold text-gray-600 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-[#005F73]" />
                    <span>Ephemeral Session QR</span>
                  </span>
                  <div className="p-4 bg-white rounded-2xl shadow-sm border border-gray-200">
                    <QRCodeSVG
                      value={activeTx.qrPayload || activeTx.transactionId}
                      size={180}
                      level="H"
                      fgColor="#005F73"
                    />
                  </div>
                  <span className="text-[11px] text-gray-400 mt-2 font-mono">
                    SHA-256 Signed • 15m TTL
                  </span>
                </div>

                {/* Large Dynamic 6-Digit OTP */}
                <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-[#faf8f5] rounded-2xl border border-[#0A9396]/30 text-center space-y-3">
                  <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                    Or Read Aloud 6-Digit Code
                  </span>
                  <div className="font-mono text-3xl sm:text-5xl font-black tracking-[0.18em] sm:tracking-widest text-[#005F73] bg-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl border border-[#0A9396]/30 shadow-sm max-w-full">
                    {activeTx.otp}
                  </div>

                  <button
                    type="button"
                    onClick={copySellerOtp}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#005F73] hover:text-[#0A9396] transition cursor-pointer"
                  >
                    {copiedOtp ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copied to clipboard!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>

                  <div className="p-3 bg-white/80 rounded-xl text-left text-[11px] text-gray-600 space-y-1">
                    <p className="font-bold text-[#005F73]">Seller Protection Notice:</p>
                    <p>
                      Do not hand over the gear until you see the green confirmation checkmark on this screen.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 bg-[#faf8f5] rounded-2xl border border-[#0A9396]/30 text-center space-y-2">
                <p className="text-sm font-bold text-[#005F73]">
                  Seller-Only Verification Code
                </p>
                <p className="text-xs text-gray-600 max-w-md mx-auto">
                  For security, the 6-digit OTP and QR code are only visible on <strong>{activeTx?.sellerName || 'the seller'}&apos;s</strong> Handshake screen. Switch back to <strong>Buyer (Verify)</strong> to enter the code they share at meetup.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Trust & Safety Directives */}
      <div className="bg-[#E9D8A6]/25 border border-[#E9D8A6] rounded-3xl p-5 text-xs text-[#334155] space-y-2">
        <h4 className="font-extrabold text-[#005F73] flex items-center gap-1.5 text-sm">
          <ShieldCheck className="w-4 h-4 text-[#005F73]" />
          <span>Zero-Trust Physical Safety Protocol</span>
        </h4>
        <ul className="list-disc pl-5 space-y-1 text-gray-700">
          <li>
            Meet strictly within campus <strong>Safe Exchange Zones</strong> (e.g. Central Library Pods, Main Gate Security, or CS Labs) under security coverage.
          </li>
          <li>Never transmit the 6-digit code via phone chat or WhatsApp prior to inspecting the physical gear.</li>
          <li>
            Both buyer and seller receive a verified digital receipt upon cryptographic seal confirmation.
          </li>
        </ul>
      </div>

      {/* ── Interactive QR Scanner Simulator Modal ───────────────────── */}
      {isScannerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-6 space-y-4 sm:space-y-5 border border-gray-200 shadow-2xl relative overflow-hidden animate-in zoom-in-95 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#005F73]" />
                <h3 className="font-extrabold text-gray-900 text-sm">
                  Simulated QR Code Scanner
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsScannerOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Simulated Camera Viewfinder */}
            <div className="relative bg-gray-950 rounded-2xl h-64 flex flex-col items-center justify-center overflow-hidden border-2 border-[#005F73]">
              {/* Corner brackets */}
              <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-[#0A9396]" />
              <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-[#0A9396]" />
              <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-[#0A9396]" />
              <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-[#0A9396]" />

              {/* Scanning laser line animation */}
              <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-[#0A9396] shadow-[0_0_12px_#0A9396] animate-pulse" />

              <div className="text-center space-y-2 z-10 px-4">
                <QrCode className="w-16 h-16 text-white/50 mx-auto animate-pulse" />
                <p className="text-xs text-white/80 font-medium">
                  Align seller&apos;s QR code within the viewfinder
                </p>
                <span className="text-[10px] text-emerald-400 font-mono block">
                  CAMERA SENSOR READY • 1080P
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={scannerSimulating}
                onClick={handleSimulateScan}
                className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-extrabold rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center gap-2"
              >
                {scannerSimulating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Decoding QR Payload & Handshaking...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Simulate Scan of Seller&apos;s Code</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsScannerOpen(false)}
                className="w-full py-2.5 text-xs text-gray-500 font-semibold hover:text-gray-800 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
