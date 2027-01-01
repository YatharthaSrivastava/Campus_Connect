'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { userAPI } from '@/lib/apiClient';
import { Copy, Check, Fingerprint } from 'lucide-react';

interface CommunityPeer {
  _id: string;
  fullName: string;
  department: string;
  collegeName?: string;
  academicYear?: number;
  skillsOffered?: string[];
  isVerified: boolean;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [members, setMembers] = useState<CommunityPeer[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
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

  const collegeDisplay = user?.collegeName || 'Pranveer Singh Institute of Technology (PSIT), Kanpur';

  useEffect(() => {
    async function fetchMembers() {
      try {
        setLoadingMembers(true);
        const res = await userAPI.getLeaderboard();
        setMembers(res.data.data || []);
      } catch (err) {
        console.error('Failed to load campus members', err);
      } finally {
        setLoadingMembers(false);
      }
    }
    fetchMembers();
  }, []);

  const platformPillars = [
    {
      title: 'Campus Marketplace',
      tag: 'Trade Gear',
      desc: 'Buy, sell, or rent semester textbooks, lab coats, and engineering drafters with verified peers.',
      href: '/marketplace',
      action: 'Browse Listings →',
      bgColor: 'bg-[#005F73]/10',
      accentColor: '#005F73',
    },
    {
      title: 'Peer Skill Exchange',
      tag: 'Share Skills',
      desc: 'Match with senior peers for 1-on-1 tutoring, code reviews, and academic project guidance.',
      href: '/skills',
      action: 'Find Peer Mentors →',
      bgColor: 'bg-[#0A9396]/15',
      accentColor: '#0A9396',
    },
    {
      title: 'Real-Time Study Finder',
      tag: 'Study Rooms',
      desc: 'Join active course study groups coordinated around library pods and campus computer labs.',
      href: '/study-groups',
      action: 'Join Study Rooms →',
      bgColor: 'bg-[#E9D8A6]/30',
      accentColor: '#005F73',
    },
    {
      title: 'Cryptographic Handshake',
      tag: 'Zero-Trust Engine',
      desc: 'Verify physical item pickups with dynamic CSPRNG OTP and ephemeral QR codes for safe purchases.',
      href: '/handshake',
      action: 'Open Handshake Screen →',
      bgColor: 'bg-[#BB3E03]/15',
      accentColor: '#BB3E03',
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── Welcome & Reputation Banner ───────────────────────────────── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full bg-[#94D2BD]/30 text-[#005F73] border border-[#0A9396]/30 shrink-0">
              Verified Member
            </span>
            <span className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full bg-[#E9D8A6] text-[#001219] border border-[#0A9396]/20 max-w-full break-words" title={collegeDisplay}>
              {collegeDisplay}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#005F73] tracking-tight break-words">
            Welcome, {user?.fullName || 'Student'}!
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1 font-medium max-w-xl">
            Trade Gear. Share Skills. Match Study Sessions — inside your verified campus network.
          </p>
        </div>

        {/* Profile link */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/profile"
            className="w-full md:w-auto px-5 py-3 sm:py-4 bg-[#005F73] hover:bg-[#0A9396] text-white text-xs font-bold rounded-2xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>My Profile →</span>
          </Link>
        </div>
      </div>

      {/* ── Student Basic Info & Profile Card ─────────────────────────── */}
      <div className="bg-[#faf8f5] rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-[#0A9396]/30 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-[#0A9396]/20">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#005F73] text-white font-black flex items-center justify-center text-lg sm:text-xl shadow-xs shrink-0">
              {user?.fullName?.[0]?.toUpperCase() || 'S'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-[#005F73] truncate">
                  {user?.fullName || 'Student'}
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#94D2BD]/30 text-[#005F73] shrink-0">
                  Active Member
                </span>
              </div>
              <p className="text-xs text-gray-600 font-medium mt-0.5 break-words">
                {collegeDisplay}
              </p>
            </div>
          </div>

          <Link
            href="/setup-profile"
            className="text-xs font-bold text-[#005F73] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Edit</span> Edit Details
          </Link>
        </div>

        {/* Key Info Badges */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mt-4 text-xs">
          <div className="bg-white p-3 rounded-2xl border border-gray-200 min-w-0">
            <span className="text-gray-400 block text-[11px] font-medium">Department</span>
            <span className="font-extrabold text-[#001219] break-words">{user?.department || 'Not set'}</span>
          </div>

          <div className="bg-white p-3 rounded-2xl border border-gray-200 min-w-0">
            <span className="text-gray-400 block text-[11px] font-medium">Academic Year</span>
            <span className="font-extrabold text-[#001219] break-words">
              {user?.academicYear
                ? `Year ${user.academicYear}${user?.section ? ` (Sec ${user.section})` : ''}`
                : 'Not set'}
            </span>
          </div>

          <div className="bg-white p-3 rounded-2xl border border-gray-200 min-w-0">
            <span className="text-gray-400 block text-[11px] font-medium">College Roll / ID</span>
            <span className="font-extrabold font-mono text-[#005F73] break-all">{user?.collegeId || 'Not set'}</span>
          </div>

          <div className="bg-white p-3 rounded-2xl border border-gray-200 min-w-0">
            <span className="text-gray-400 block text-[11px] font-medium">Your Unique ID</span>
            {user?.uniqueId ? (
              <button
                type="button"
                onClick={handleCopyUniqueId}
                title="Copy your Unique ID so others can message you"
                className="inline-flex items-center gap-1.5 font-extrabold font-mono text-[#005F73] hover:text-[#0A9396] transition cursor-pointer break-all"
              >
                <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                <span>{user.uniqueId}</span>
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 opacity-60 shrink-0" />
                )}
              </button>
            ) : (
              <span className="font-extrabold text-[#0A9396]">Generating...</span>
            )}
          </div>
        </div>

        {/* Skills Summary */}
        {user?.skillsOffered && user.skillsOffered.length > 0 && (
          <div className="mt-4 pt-3 border-t border-[#0A9396]/15 flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-gray-500">Your Offered Skills:</span>
            {user.skillsOffered.map((s) => (
              <span key={s} className="px-2.5 py-0.5 bg-white text-[#005F73] font-bold text-[10px] rounded-full border border-[#005F73]/20">
                {s}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ── Quick Action Shortcuts ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'List Item for Sale', href: '/marketplace', color: 'hover:border-[#005F73]' },
          { label: 'Find Peer Mentor', href: '/skills', color: 'hover:border-[#0A9396]' },
          { label: 'Join Study Pod', href: '/study-groups', color: 'hover:border-[#001219]' },
        ].map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className={`p-4 bg-white rounded-2xl border border-gray-200 shadow-xs transition flex items-center gap-3 ${action.color}`}
          >
            <span className="text-xs font-bold text-[#001219] leading-tight">{action.label}</span>
          </Link>
        ))}
      </div>

      {/* ── Four Platform Pillars Grid ────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {platformPillars.map((p) => (
          <div
            key={p.title}
            className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-xs hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl ${p.bgColor} flex items-center justify-center shadow-xs shrink-0`}
                >
                  <span className="font-black text-sm" style={{ color: p.accentColor }}>
                    {p.title.split(' ').map(w => w[0]).join('').slice(0, 3)}
                  </span>
                </div>
                <span className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full bg-[#E9D8A6] text-[#001219] whitespace-nowrap">
                  {p.tag}
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-extrabold text-[#005F73]">{p.title}</h2>
              <p className="text-xs text-gray-600 mt-2 leading-relaxed font-medium">
                {p.desc}
              </p>
            </div>

            <div className="pt-4 mt-6 border-t border-gray-100">
              <Link
                href={p.href}
                className="w-full py-2.5 px-4 rounded-xl text-center text-sm font-bold text-white bg-[#005F73] hover:bg-[#0A9396] transition block shadow-xs"
              >
                {p.action}
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* ── Verified Campus Peers ─────────────────────────────────────── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border border-gray-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#005F73] flex items-center gap-2">
              Active Campus Peers
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Connect with verified peers across your campus network.
            </p>
          </div>
          <Link href="/skills" className="self-start sm:self-auto text-xs font-bold px-3 py-1.5 rounded-full bg-[#E9D8A6] text-[#001219] hover:opacity-90 transition whitespace-nowrap">
            Explore Peers →
          </Link>
        </div>

        {loadingMembers ? (
          <div className="py-8 text-center text-xs text-gray-400">Loading campus peers...</div>
        ) : members.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400">No campus peers available yet.</div>
        ) : (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-400 uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Top Skills</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {members.slice(0, 5).map((peer) => {
                  const isCurrentUser = peer._id === user?.id;
                  return (
                    <tr
                      key={peer._id}
                      className={`hover:bg-gray-50 transition ${
                        isCurrentUser ? 'bg-[#faf8f5] font-bold' : ''
                      }`}
                    >
                      <td className="py-3 px-3">
                        <div className="font-extrabold text-[#005F73]">
                          {peer.fullName} {isCurrentUser && '(You)'}
                        </div>
                        <span className="text-[10px] text-[#0A9396] font-bold">
                          ✓ Verified Peer
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#001219]">
                        {peer.department || 'Not set'}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {peer.skillsOffered?.slice(0, 2).map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[10px] font-semibold"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-xs text-[#0A9396]">
                        Active
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── User Flow Guide ───────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs">
        <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
          The CampusConnect Verified Journey
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-[#005F73]/10 rounded-xl">
            <strong className="text-[#005F73] block mb-1">01. Discover</strong>
            Browse academic items by price or find DBMS / OS peer mentors.
          </div>
          <div className="p-3 bg-[#0A9396]/15 rounded-xl">
            <strong className="text-[#005F73] block mb-1">02. Coordinate</strong>
            Join study pods or schedule 1-on-1 sessions at Library Pod 3.
          </div>
          <div className="p-3 bg-[#E9D8A6]/40 rounded-xl">
            <strong className="text-[#001219] block mb-1">03. Handshake</strong>
            Meet on campus and verify your purchase with 6-digit OTP &amp; QR.
          </div>
          <div className="p-3 bg-[#BB3E03]/15 rounded-xl">
            <strong className="text-[#BB3E03] block mb-1">04. Review</strong>
            Leave a rating to help build trust across your campus community.
          </div>
        </div>
      </div>
    </div>
  );
}
