'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthModal from '@/components/AuthModal';
import {
  Package,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  MapPin,
  Zap,
  Users,
  Search,
  Building2,
  UserCheck,
  Lock,
  KeyRound,
  Clock,
  Radio,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Package,
    title: 'Campus Marketplace',
    description:
      'Buy and sell semester textbooks, lab coats, engineering drafters, and calculators directly with verified peers — with clear seller pricing, photos, and condition grading.',
    color: 'from-[#005F73] to-[#0A9396]',
  },
  {
    icon: Users,
    title: 'Peer Skill Exchange',
    description:
      'Connect with peers for 1-on-1 DBMS tutoring, code reviews, DSA prep, and project mentorship across your campus community.',
    color: 'from-[#0A9396] to-[#94D2BD]',
  },
  {
    icon: BookOpen,
    title: 'Real-Time Study Groups',
    description:
      'Find active study sessions happening right now across Library Pods and CS Labs. Join live via WebSocket-powered group coordination.',
    color: 'from-[#001219] to-[#005F73]',
  },
  {
    icon: ShieldCheck,
    title: 'Cryptographic Handshake',
    description:
      'Complete physical item purchases and pickups with CSPRNG-generated 6-digit OTP and ephemeral QR code — verified in constant time.',
    color: 'from-[#BB3E03] to-[#EE9B00]',
  },
];

const STATS = [
  { label: 'Active Students', value: '1,200+', icon: Users },
  { label: 'Items Listed', value: '850+', icon: Package },
  { label: 'Study Sessions', value: '340+', icon: BookOpen },
  { label: 'Verified Purchases', value: '620+', icon: ShieldCheck },
];

export default function HomePage() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'login' | 'signup'>('login');

  useEffect(() => {
    if (!isLoading && isAuthenticated && !modalOpen) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, isLoading, router, modalOpen]);

  const openModal = (tab: 'login' | 'signup') => {
    setModalTab(tab);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#001219]">
      {/* ── Sticky Top Navigation Bar ─────────────────────────────────── */}
      <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#0A9396]/20 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#005F73] flex items-center justify-center text-white text-lg shadow-xs">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-lg text-[#005F73] tracking-tight">
                CampusConnect
              </span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E9D8A6] text-[#001219] border border-[#0A9396]/20">
                Multi-Campus
              </span>
            </div>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => openModal('login')}
              className="px-4 py-2 text-sm font-bold text-[#005F73] hover:bg-[#E9D8A6]/40 rounded-xl transition cursor-pointer"
            >
              Log In
            </button>
            <button
              onClick={() => openModal('signup')}
              className="px-4 py-2 text-sm font-bold text-white bg-[#005F73] hover:bg-[#0A9396] rounded-xl transition shadow-xs cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </nav>

      {/* ── Hero Section with Ocean Sunset Palette Gradient ───────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#001219] via-[#005F73] to-[#0A9396] text-white py-24 px-4">
        {/* Abstract warm sunset blobs */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-10 left-1/4 w-96 h-96 bg-[#0A9396]/20 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-72 h-72 bg-[#EE9B00]/15 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-bold mb-6 border border-white/20">
            <span className="w-2 h-2 bg-[#94D2BD] rounded-full animate-pulse" />
            <span>Open to All Colleges & Universities · Any Email Welcome</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight mb-6">
            Your Campus. <br />
            <span className="text-[#E9D8A6]">Connected. Trusted. Rewarded.</span>
          </h1>

          <p className="text-base md:text-xl text-[#94D2BD] max-w-2xl mx-auto mb-10 leading-relaxed font-medium">
            CampusConnect is a{' '}
            <strong className="text-white">peer-to-peer academic platform</strong> for college students — buy &amp; sell gear, share skills, and join live study groups inside a verified campus network.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => openModal('signup')}
              className="px-8 py-4 bg-[#EE9B00] hover:bg-[#CA6702] text-[#001219] hover:text-white font-extrabold text-base rounded-2xl transition shadow-xl cursor-pointer"
            >
              Join CampusConnect — Free
            </button>
            <button
              onClick={() => openModal('login')}
              className="px-8 py-4 border-2 border-white/40 text-white font-bold text-base rounded-2xl hover:bg-white/10 transition cursor-pointer"
            >
              Sign In to Your Account
            </button>
          </div>
        </div>
      </section>

      {/* ── Live Stats Bar ─────────────────────────────────────────────── */}
      <section className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
          {STATS.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="text-center">
                <div className="flex justify-center mb-1 text-[#005F73]">
                  <Icon className="w-6 h-6" />
                </div>
                <div className="text-2xl font-black text-[#005F73]">{s.value}</div>
                <div className="text-xs font-semibold text-gray-500 mt-0.5">{s.label}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Platform Features Grid ─────────────────────────────────────── */}
      <section className="py-20 px-4 max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-black text-[#005F73] mb-4">
            Everything your campus life needs
          </h2>
          <p className="text-[#001219]/80 text-base max-w-2xl mx-auto">
            Four integrated modules that create a complete, trust-verified campus ecosystem — from
            the first textbook you sell to the last exam you ace together.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs hover:shadow-md transition group"
              >
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-4 shadow-sm text-white`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-extrabold text-[#005F73] mb-2 group-hover:text-[#0A9396] transition">
                  {f.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── How It Works ───────────────────────────────────────────────── */}
      <section className="py-20 px-4 bg-white border-y border-gray-200">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <h2 className="text-3xl font-black text-[#005F73] mb-3">How it works</h2>
          <p className="text-gray-600">From sign-up to verified campus exchange in 4 simple steps.</p>
        </div>

        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Select College',
              desc: 'Select your college and sign up with any email in under 30 seconds.',
              icon: Building2,
            },
            {
              step: '02',
              title: 'Complete Profile',
              desc: 'Add your department, year, and skills to unlock peer matching.',
              icon: UserCheck,
            },
            {
              step: '03',
              title: 'Discover & Connect',
              desc: 'Browse marketplace gear with photos, find mentors, or join live study pods.',
              icon: Search,
            },
            {
              step: '04',
              title: 'Verify & Complete',
              desc: 'Meet on campus, scan QR or enter the 6-digit OTP to confirm your purchase.',
              icon: ShieldCheck,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="relative text-center p-6 rounded-3xl bg-[#faf8f5] border border-[#0A9396]/25">
                <div className="w-12 h-12 rounded-full bg-[#005F73] text-white font-black text-sm flex items-center justify-center mx-auto mb-3">
                  {item.step}
                </div>
                <div className="flex justify-center mb-2 text-[#005F73]">
                  <Icon className="w-6 h-6" />
                </div>
                <h4 className="font-extrabold text-[#005F73] mb-1">{item.title}</h4>
                <p className="text-xs text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Trust & Security Section ────────────────────────────────────── */}
      <section className="py-20 px-4 max-w-5xl mx-auto">
        <div className="bg-gradient-to-br from-[#001219] via-[#005F73] to-[#0A9396] rounded-3xl p-10 text-white text-center shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-4 border border-white/20">
            <Lock className="w-8 h-8 text-[#E9D8A6]" />
          </div>
          <h2 className="text-2xl md:text-3xl font-black mb-3">
            Zero-Trust Security & Physical Meetup Engine
          </h2>
          <p className="text-[#94D2BD] max-w-2xl mx-auto mb-8 text-sm leading-relaxed">
            Every transaction is protected by CSPRNG-generated OTPs, SHA-256 HMAC hashing, and
            constant-time timingSafeEqual verification. Ephemeral QR codes expire in 15 minutes — making every
            campus exchange cryptographically secure.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {[
              { label: 'CSPRNG OTP', icon: KeyRound },
              { label: 'SHA-256 Storage', icon: ShieldCheck },
              { label: '15-min TTL', icon: Clock },
              { label: 'Socket.io Real-time', icon: Radio },
            ].map((badge) => {
              const Icon = badge.icon;
              return (
                <span
                  key={badge.label}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/10 border border-white/20 rounded-full text-xs font-bold text-[#E9D8A6]"
                >
                  <Icon className="w-3.5 h-3.5 text-[#E9D8A6]" />
                  <span>{badge.label}</span>
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ─────────────────────────────────────────────────── */}
      <section className="py-16 px-4 bg-[#E9D8A6]/20 border-t border-[#0A9396]/20">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-black text-[#005F73] mb-3">
            Ready to join your campus network?
          </h2>
          <p className="text-gray-600 text-sm mb-8">
            Sign up for free with any email and start buying, selling, and collaborating with peers.
          </p>
          <button
            onClick={() => openModal('signup')}
            className="px-10 py-4 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold text-base rounded-2xl transition shadow-md cursor-pointer"
          >
            Get Started — It&apos;s Free
          </button>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────── */}
      <footer className="py-8 px-4 bg-white border-t border-gray-200 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <GraduationCap className="w-5 h-5 text-[#005F73]" />
          <span className="font-extrabold text-[#005F73]">CampusConnect</span>
          <span className="text-xs text-gray-400">by HackForge · Inter-Campus Network</span>
        </div>
        <p className="text-xs text-gray-400">
          Built with Ocean Sunset UI/UX Specification v2.0.0
        </p>
      </footer>

      {/* ── Floating Auth Modal ─────────────────────────────────────────── */}
      {modalOpen && (
        <AuthModal
          defaultTab={modalTab}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
