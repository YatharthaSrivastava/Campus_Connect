'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { COLLEGES } from '@/lib/colleges';
import { AlertCircle, Check, Eye, EyeOff, MailCheck } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function RegisterPage() {
  const [collegeName, setCollegeName] = useState('');
  const [customCollege, setCustomCollege] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [verificationSentTo, setVerificationSentTo] = useState('');

  const { register, loginWithGoogle, firebaseEnabled } = useAuth();
  const router = useRouter();

  const handleGoogleSignIn = async () => {
    setError('');
    const finalCollege = collegeName === 'other' ? customCollege.trim() : collegeName;
    if (!finalCollege) {
      setError('Please select or enter your college / university name before continuing.');
      return;
    }
    setGoogleLoading(true);
    try {
      await loginWithGoogle(finalCollege);
      router.push('/dashboard');
    } catch (err: unknown) {
      setError((err as { message?: string })?.message || 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const finalCollege = collegeName === 'other' ? customCollege.trim() : collegeName;
    if (!finalCollege) {
      setError('Please select or enter your college name.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await register(email.trim(), password, fullName.trim(), finalCollege);
      if (result.requiresVerification) {
        setVerificationSentTo(result.email);
        return;
      }
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Registration failed. Please try again.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  if (verificationSentTo) {
    return (
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl p-6 sm:p-8 border border-gray-100 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
          <MailCheck className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-extrabold text-[#005F73]">Verify your email</h1>
        <p className="text-xs sm:text-sm text-gray-600">
          We sent a verification link to <strong>{verificationSentTo}</strong>. Click the link in
          your inbox (check spam too), then sign in.
        </p>
        <Link
          href="/login"
          className="inline-block w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold rounded-xl transition"
        >
          Go to Log In →
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl p-5 sm:p-8 border border-gray-100">
      <div className="text-center mb-5 sm:mb-6 flex flex-col items-center">
        <BrandLogo size="lg" className="mb-3" />
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#005F73]">Create your account</h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">
          Join the verified inter-campus peer network
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-[#BB3E03] font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {firebaseEnabled && (
        <div className="mb-4 space-y-4">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full py-2.5 px-4 bg-white hover:bg-gray-50 border border-gray-300 text-[#001219] font-bold text-sm rounded-xl transition flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <GoogleIcon />
            <span>{googleLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
          </button>
          <div className="relative flex items-center justify-center">
            <div className="border-t border-gray-200 w-full" />
            <span className="bg-white px-3 text-[11px] font-semibold text-gray-400 absolute">
              OR SIGN UP WITH EMAIL
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 bg-[#E9D8A6]/25 border border-[#0A9396]/30 rounded-2xl space-y-2">
          <label className="block text-xs font-black text-[#005F73] uppercase tracking-wider">
            1. Select Your College / University First *
          </label>
          <select
            value={collegeName}
            onChange={(e) => {
              setCollegeName(e.target.value);
              setError('');
            }}
            required
            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-[#001219] outline-none focus:border-[#0A9396]"
          >
            <option value="">-- Select your college / university --</option>
            {COLLEGES.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.city})
              </option>
            ))}
            <option value="other">Other / Not Listed (Type Custom)</option>
          </select>

          {collegeName === 'other' && (
            <div className="space-y-1.5 mt-2">
              <input
                type="text"
                required
                placeholder="Enter official College / University name & city..."
                value={customCollege}
                onChange={(e) => {
                  setCustomCollege(e.target.value);
                  setError('');
                }}
                className="w-full px-3 py-2 bg-white border border-[#0A9396] rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#0A9396]/30"
              />
              <p className="text-[11px] text-[#005F73] font-medium">
                Custom college names are verified automatically by Gemini AI to ensure real institutions.
              </p>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-[#001219] mb-1.5">Full Name *</label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setError('');
            }}
            placeholder="Your full name"
            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#001219] mb-1.5">Email Address *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder="you@gmail.com, student@domain.com..."
            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
          />
          <p className="text-[11px] text-[#0A9396] mt-1 font-semibold flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            <span>
              {firebaseEnabled
                ? 'We’ll send a verification link to confirm your email'
                : 'Any personal (Gmail, Yahoo, Outlook) or college email accepted'}
            </span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#001219] mb-1.5">Password *</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="Minimum 8 characters"
              className="w-full px-4 py-3 pr-11 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#005F73] cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={
            isLoading ||
            !email ||
            !fullName ||
            password.length < 8 ||
            !(collegeName === 'other' ? customCollege.trim() : collegeName)
          }
          className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              {collegeName === 'other' ? 'Verifying college...' : 'Creating account...'}
            </span>
          ) : (
            'Create Free Account →'
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-gray-500">
          Already have an account?{' '}
          <Link href="/login" className="text-[#005F73] font-bold hover:underline">
            Log in
          </Link>
        </p>
        <Link href="/" className="inline-block mt-2 text-xs text-gray-400 hover:text-[#005F73]">
          ← Back to CampusConnect
        </Link>
      </div>
    </div>
  );
}
