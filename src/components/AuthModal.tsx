'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { COLLEGES } from '@/lib/colleges';
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Lock, MailCheck, X } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';

interface AuthModalProps {
  defaultTab: 'login' | 'signup';
  onClose: () => void;
}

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

export default function AuthModal({ defaultTab, onClose }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'signup'>(defaultTab);
  const router = useRouter();
  const {
    login,
    loginWithGoogle,
    register,
    sendPasswordReset,
    resendVerificationEmail,
    firebaseEnabled,
  } = useAuth();
  const overlayRef = useRef<HTMLDivElement>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');

  // Forgot password inline mode
  const [forgotMode, setForgotMode] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Google loading state
  const [googleLoading, setGoogleLoading] = useState(false);

  // Signup state
  const [signupCollege, setSignupCollege] = useState('');
  const [customCollege, setCustomCollege] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [verificationSentTo, setVerificationSentTo] = useState('');

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const clearFeedback = () => {
    setLoginError('');
    setSignupError('');
    setInfoMessage('');
    setNeedsVerification(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoginLoading(true);
    try {
      await login(loginEmail.trim(), loginPassword);
      onClose();
      router.push('/dashboard');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      }
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Login failed. Please check your email and password.';
      setLoginError(msg);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setInfoMessage('');
    setResetLoading(true);
    try {
      await sendPasswordReset(loginEmail.trim());
      setInfoMessage('Password reset link sent! Check your email inbox (and spam folder).');
    } catch (err: unknown) {
      setLoginError(
        (err as { message?: string })?.message || 'Could not send password reset email.'
      );
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setLoginError('');
    setInfoMessage('');
    setLoginLoading(true);
    try {
      await resendVerificationEmail(loginEmail.trim(), loginPassword);
      setInfoMessage('Verification link resent! Please check your inbox and spam folder.');
    } catch (err: unknown) {
      setLoginError(
        (err as { message?: string })?.message || 'Could not resend verification email.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    clearFeedback();
    const chosenCollege =
      tab === 'signup'
        ? signupCollege === 'other'
          ? customCollege.trim()
          : signupCollege
        : undefined;
    if (tab === 'signup' && !chosenCollege) {
      setSignupError('Please select or enter your college / university name first.');
      return;
    }
    setGoogleLoading(true);
    try {
      await loginWithGoogle(chosenCollege);
      onClose();
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'Google sign-in failed.';
      if (tab === 'login') setLoginError(msg);
      else setSignupError(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const finalCollegeName = signupCollege === 'other' ? customCollege.trim() : signupCollege;
    if (!finalCollegeName) {
      setSignupError('Please select or specify your college name.');
      return;
    }

    if (signupPassword.length < 8) {
      setSignupError('Password must be at least 8 characters long.');
      return;
    }

    setSignupLoading(true);
    try {
      const result = await register(
        signupEmail.trim(),
        signupPassword,
        signupName.trim(),
        finalCollegeName
      );
      if (result.requiresVerification) {
        setVerificationSentTo(result.email);
        setLoginEmail(result.email);
        return;
      }
      router.push('/dashboard');
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Registration failed. Please try again.';
      setSignupError(msg);
    } finally {
      setSignupLoading(false);
    }
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'rgba(0, 18, 25, 0.75)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200 max-h-[92dvh] flex flex-col border border-[#0A9396]/20">
        {/* Modal Header */}
        <div className="bg-gradient-to-br from-[#001219] via-[#005F73] to-[#0A9396] px-4 sm:px-6 pt-5 sm:pt-6 pb-5 sm:pb-6 text-white text-center relative flex-shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white text-sm font-bold transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex justify-center mb-2">
            <BrandLogo size="md" />
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">CampusConnect</h2>
          <p className="text-[#94D2BD] text-xs mt-0.5">Verified Peer Exchange for All Colleges</p>

          {/* Tab Switcher */}
          <div className="flex bg-black/25 rounded-2xl p-1 mt-4 gap-1 border border-white/10">
            <button
              onClick={() => {
                setTab('login');
                setForgotMode(false);
                setVerificationSentTo('');
                clearFeedback();
              }}
              className={`flex-1 py-2 text-sm font-extrabold rounded-xl transition cursor-pointer ${
                tab === 'login'
                  ? 'bg-white text-[#005F73] shadow-sm'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              Log In
            </button>
            <button
              onClick={() => {
                setTab('signup');
                setForgotMode(false);
                setVerificationSentTo('');
                clearFeedback();
              }}
              className={`flex-1 py-2 text-sm font-extrabold rounded-xl transition cursor-pointer ${
                tab === 'signup'
                  ? 'bg-white text-[#005F73] shadow-sm'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {tab === 'login' ? (
            forgotMode ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="text-center space-y-1">
                  <h3 className="text-base font-extrabold text-[#005F73]">Reset your password</h3>
                  <p className="text-xs text-gray-500">
                    Enter your registered email and we&apos;ll send you a secure reset link.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#001219] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="you@gmail.com, student@college.in..."
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
                  />
                </div>

                {infoMessage && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {loginError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-[#BB3E03] font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={resetLoading || !loginEmail}
                  className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {resetLoading ? 'Sending reset link...' : 'Send Password Reset Link'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    clearFeedback();
                  }}
                  className="w-full text-center text-xs text-[#005F73] font-bold hover:underline cursor-pointer"
                >
                  ← Back to Log In
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                {firebaseEnabled && (
                  <>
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
                        OR WITH EMAIL
                      </span>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#001219] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    autoFocus={!firebaseEnabled}
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      clearFeedback();
                    }}
                    placeholder="you@gmail.com, student@college.in..."
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#001219]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        clearFeedback();
                      }}
                      className="text-[11px] font-bold text-[#005F73] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        clearFeedback();
                      }}
                      placeholder="Enter your password"
                      className="w-full px-4 py-3 pr-11 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#005F73] cursor-pointer"
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {infoMessage && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {loginError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-[#BB3E03] font-semibold space-y-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{loginError}</span>
                    </div>
                    {needsVerification && firebaseEnabled && (
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        className="text-[#005F73] underline font-bold cursor-pointer"
                      >
                        Resend verification email
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading || !loginEmail || !loginPassword}
                  className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {loginLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Signing in...
                    </span>
                  ) : (
                    'Sign In to Dashboard →'
                  )}
                </button>

                <p className="text-center text-xs text-gray-500 pt-1">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signup');
                      clearFeedback();
                    }}
                    className="text-[#005F73] font-bold hover:underline cursor-pointer"
                  >
                    Sign up free
                  </button>
                </p>
              </form>
            )
          ) : verificationSentTo ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
                <MailCheck className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-[#005F73]">Verify your email</h3>
                <p className="text-xs text-gray-600 max-w-xs mx-auto">
                  We sent a verification link to <strong>{verificationSentTo}</strong>. Open the
                  link (check spam too), then come back and log in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setVerificationSentTo('');
                  setInfoMessage('Once verified, sign in below with your email and password.');
                }}
                className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold rounded-xl transition cursor-pointer"
              >
                Go to Log In →
              </button>
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              {firebaseEnabled && (
                <>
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
                </>
              )}

              {/* Step 1: College Selection FIRST */}
              <div className="p-3.5 bg-[#E9D8A6]/25 border border-[#0A9396]/30 rounded-2xl space-y-2">
                <label className="block text-xs font-black text-[#005F73] uppercase tracking-wider">
                  1. Select Your College / University First *
                </label>
                <select
                  value={signupCollege}
                  onChange={(e) => {
                    setSignupCollege(e.target.value);
                    setSignupError('');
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

                {signupCollege === 'other' && (
                  <div className="space-y-1.5 mt-2">
                    <input
                      type="text"
                      required
                      placeholder="Enter official College / University name & city..."
                      value={customCollege}
                      onChange={(e) => {
                        setCustomCollege(e.target.value);
                        setSignupError('');
                      }}
                      className="w-full px-3 py-2 bg-white border border-[#0A9396] rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#0A9396]/30"
                    />
                    <p className="text-[11px] text-[#005F73] font-medium">
                      Custom college names are verified automatically by Gemini AI.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#001219] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={signupName}
                  onChange={(e) => {
                    setSignupName(e.target.value);
                    setSignupError('');
                  }}
                  placeholder="Your full name"
                  minLength={2}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#001219] mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => {
                    setSignupEmail(e.target.value);
                    setSignupError('');
                  }}
                  placeholder="you@gmail.com, student@domain.com..."
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
                />
                <p className="text-[11px] text-[#0A9396] mt-1 font-semibold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {firebaseEnabled
                      ? 'We’ll send a verification link to confirm your email'
                      : 'Any personal or institutional email accepted'}
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#001219] mb-1.5">Password *</label>
                <div className="relative">
                  <input
                    type={showSignupPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => {
                      setSignupPassword(e.target.value);
                      setSignupError('');
                    }}
                    placeholder="Minimum 8 characters"
                    className="w-full px-4 py-3 pr-11 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#0A9396] focus:ring-2 focus:ring-[#0A9396]/20 transition bg-gray-50/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#005F73] cursor-pointer"
                    aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                  >
                    {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {signupError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-[#BB3E03] font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{signupError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  signupLoading ||
                  !signupEmail ||
                  !signupName ||
                  signupPassword.length < 8 ||
                  !(signupCollege === 'other' ? customCollege.trim() : signupCollege)
                }
                className="w-full py-3 bg-[#005F73] hover:bg-[#0A9396] text-white font-extrabold rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer"
              >
                {signupLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    {signupCollege === 'other' ? 'Verifying college...' : 'Creating account...'}
                  </span>
                ) : (
                  'Create Free Account →'
                )}
              </button>

              <p className="text-center text-xs text-gray-500 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    clearFeedback();
                  }}
                  className="text-[#005F73] font-bold hover:underline cursor-pointer"
                >
                  Log in
                </button>
              </p>
            </form>
          )}

          {/* Trust footer */}
          <div className="mt-5 pt-4 border-t border-gray-100 text-center">
            <p className="text-[11px] text-gray-400 flex items-center justify-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#0A9396]" />
              <span>Zero-Trust Engine · Multi-Campus Network · Real-Time Exchange</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
