'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { userAPI, ratingsAPI } from '@/lib/apiClient';
import {
  ShieldCheck,
  Lightbulb,
  Star,
  Award,
  BookOpen,
  Edit3,
  Package,
  Lock,
  CheckCircle2,
  Copy,
  Check,
  Fingerprint,
} from 'lucide-react';

interface TransactionItem {
  _id: string;
  listingId?: string;
  buyerId: string;
  sellerId: string;
  status: string;
  completedAt?: string;
  createdAt: string;
}

interface PeerReview {
  _id: string;
  reviewerName: string;
  stars: number;
  feedback: string;
  createdAt: string;
}

export default function ProfilePage() {
  const { user } = useAuth();

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [reviews, setReviews] = useState<PeerReview[]>([]);
  const [avgRating, setAvgRating] = useState<number>(5.0);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'reviews'>('overview');
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyUniqueId = async () => {
    if (!user?.uniqueId) return;
    try {
      await navigator.clipboard.writeText(user.uniqueId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        setLoadingHistory(true);
        // Load transactions
        const txRes = await userAPI.getMyTransactions();
        setTransactions(txRes.data.data || []);

        // Load reviews
        const revRes = await ratingsAPI.getUserRatings(user.id);
        const data = revRes.data.data || {};
        setReviews(data.ratings || []);
        if (data.averageRating) setAvgRating(data.averageRating);
      } catch (err) {
        console.error('Failed to load profile details:', err);
      } finally {
        setLoadingHistory(false);
      }
    }
    loadData();
  }, [user]);

  const badges = [
    {
      name: 'Handshake Pioneer',
      icon: ShieldCheck,
      desc: 'Completed verified cryptographic handshakes.',
      unlocked: transactions.length > 0,
      color: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      name: 'Campus Mentor',
      icon: Lightbulb,
      desc: 'Shared academic skills with peer students.',
      unlocked: (user?.skillsOffered?.length ?? 0) > 0,
      color: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      name: 'Five-Star Scholar',
      icon: Star,
      desc: 'Maintained a 4.5+ average rating from peers.',
      unlocked: avgRating >= 4.5,
      color: 'bg-purple-50 text-purple-700 border-purple-200',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* ── Profile Header Card ─────────────────────────────────────── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-gray-200 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-56 h-56 sm:w-80 sm:h-80 bg-gradient-to-br from-[#005F73]/10 to-[#0A9396]/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 w-full sm:w-auto">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#005F73] to-[#0A9396] text-white flex items-center justify-center font-black text-2xl sm:text-3xl shadow-md shrink-0">
              {user?.fullName?.[0]?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-[#005F73] break-words">{user?.fullName || 'Student'}</h1>
                <span className="text-[11px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#0A9396]/15 text-[#005F73] border border-[#0A9396]/30 shrink-0">
                  ✓ Verified
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5 break-all sm:break-normal">
                {user?.email}
                {user?.department ? ` · ${user.department}` : ''}
                {user?.academicYear ? ` · Year ${user.academicYear}` : ''}
                {user?.section ? ` · Sec ${user.section}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {user?.uniqueId && (
                  <button
                    type="button"
                    onClick={handleCopyUniqueId}
                    title="Click to copy your Unique ID"
                    className="inline-flex items-center gap-1.5 font-mono text-xs bg-[#005F73]/10 hover:bg-[#005F73]/15 text-[#005F73] border border-[#005F73]/25 px-2.5 py-0.5 rounded-md font-extrabold transition cursor-pointer"
                  >
                    <Fingerprint className="w-3.5 h-3.5" />
                    <span>ID: {user.uniqueId}</span>
                    {copiedId ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-70" />
                    )}
                  </button>
                )}
                {user?.collegeId && (
                  <span className="inline-block font-mono text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md font-bold break-all">
                    Roll: {user.collegeId}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
            <Link
              href="/setup-profile"
              className="w-full sm:w-auto px-4 py-2.5 sm:py-3 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-2xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </Link>
          </div>
        </div>

        {/* Bio */}
        {user?.bio && (
          <div className="mt-5 pt-4 border-t border-gray-100 text-xs text-[#334155] leading-relaxed break-words">
            &ldquo;{user.bio}&rdquo;
          </div>
        )}
      </div>

      {/* ── Tabs Navigation ─────────────────────────────────────────── */}
      <div className="flex bg-white rounded-2xl p-1 sm:p-1.5 border border-gray-200 shadow-xs w-full sm:max-w-md overflow-x-auto scrollbar-hide">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-[#005F73] text-white shadow-xs'
              : 'text-[#334155] hover:bg-gray-100'
          }`}
        >
          Overview & Skills
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap ${
            activeTab === 'history'
              ? 'bg-[#005F73] text-white shadow-xs'
              : 'text-[#334155] hover:bg-gray-100'
          }`}
        >
          Handshakes ({transactions.length})
        </button>
        <button
          onClick={() => setActiveTab('reviews')}
          className={`flex-1 py-2 px-2 text-[11px] sm:text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap ${
            activeTab === 'reviews'
              ? 'bg-[#005F73] text-white shadow-xs'
              : 'text-[#334155] hover:bg-gray-100'
          }`}
        >
          Reviews ({reviews.length})
        </button>
      </div>

      {/* ── Tab Content: Overview ───────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Skills Offered Card */}
          <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-[#005F73] text-base flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-[#EE9B00]" />
                <span>Skills You Can Offer / Teach</span>
              </h2>
              <Link href="/setup-profile" className="text-xs text-[#0A9396] font-bold hover:underline">
                Manage
              </Link>
            </div>
            {user?.skillsOffered && user.skillsOffered.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {user.skillsOffered.map((s) => (
                  <span
                    key={s}
                    className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#005F73]/10 text-[#005F73] border border-[#005F73]/20"
                  >
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400">
                No skills added yet.{' '}
                <Link href="/setup-profile" className="text-[#005F73] font-bold hover:underline">
                  Add skills you can help peers with.
                </Link>
              </p>
            )}
          </div>

          {/* Skills Needed Card */}
          <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-[#0A9396] text-base flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0A9396]" />
                <span>Skills You Want to Learn</span>
              </h2>
              <Link href="/setup-profile" className="text-xs text-[#0A9396] font-bold hover:underline">
                Manage
              </Link>
            </div>
            {user?.skillsNeeded && user.skillsNeeded.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {user.skillsNeeded.map((s) => (
                  <span
                    key={s}
                    className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#0A9396]/15 text-[#005F73] border border-[#0A9396]/25"
                  >
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400">
                No learning goals added yet.{' '}
                <Link href="/setup-profile" className="text-[#0A9396] font-bold hover:underline">
                  Add subjects you need help with.
                </Link>
              </p>
            )}
          </div>

          {/* Badges Grid (Full width) */}
          <div className="md:col-span-2 bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-gray-200 shadow-xs space-y-4">
            <h2 className="font-extrabold text-[#005F73] text-base flex items-center gap-2">
              <Award className="w-5 h-5 text-[#005F73] shrink-0" />
              <span>Campus Badges & Trust Accreditations</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {badges.map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.name}
                    className={`p-4 rounded-2xl border transition ${
                      b.unlocked ? b.color : 'bg-gray-50 border-gray-200 opacity-50'
                    }`}
                  >
                    <div className="mb-2">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-xs">{b.name}</h3>
                    <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">{b.desc}</p>
                    <span className="inline-flex items-center gap-1 mt-2 text-[10px] font-extrabold uppercase">
                      {b.unlocked ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Unlocked</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-gray-400" />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Tab Content: History ────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-gray-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <h2 className="font-extrabold text-[#005F73] text-base flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#005F73]" />
              <span>Verified Handshake History</span>
            </h2>
            <span className="text-xs text-gray-400">Total: {transactions.length} transfers</span>
          </div>

          {loadingHistory ? (
            <div className="py-12 text-center text-sm text-gray-400">Loading history...</div>
          ) : transactions.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto text-gray-400">
                <Package className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-gray-600">No completed transactions yet</p>
              <p className="text-xs text-gray-400">
                Browse the marketplace or match with a peer to complete your first physical transfer!
              </p>
              <Link
                href="/marketplace"
                className="inline-block mt-3 px-4 py-2 bg-[#005F73] text-white text-xs font-bold rounded-xl"
              >
                Browse Marketplace →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {transactions.map((tx) => (
                <div key={tx._id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-gray-700">
                        TX: {tx._id.slice(-8).toUpperCase()}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        {tx.status}
                      </span>
                    </div>
                    <span className="text-[11px] text-gray-400">
                      {new Date(tx.createdAt).toLocaleDateString()} at{' '}
                      {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-[#0A9396]">Completed</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Tab Content: Reviews ────────────────────────────────────── */}
      {activeTab === 'reviews' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-gray-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div>
              <h2 className="font-extrabold text-[#005F73] text-base flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>Peer Feedback & Reviews</span>
              </h2>
              <span className="text-xs text-gray-500">
                Average Rating:{' '}
                <strong className="text-amber-500 font-extrabold">{avgRating} / 5</strong> ({reviews.length} reviews)
              </span>
            </div>
          </div>

          {reviews.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto text-amber-500">
                <Star className="w-6 h-6 fill-amber-500" />
              </div>
              <p className="text-sm font-bold text-gray-600">No reviews received yet</p>
              <p className="text-xs text-gray-400">
                Complete purchases or mentor a peer to receive 5-star ratings and reviews!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r._id} className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#005F73]">{r.reviewerName}</span>
                    <div className="flex text-amber-400 text-sm gap-0.5">
                      {Array.from({ length: r.stars }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-[#334155]">{r.feedback || 'Great exchange!'}</p>
                  <span className="text-[10px] text-gray-400 block">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
