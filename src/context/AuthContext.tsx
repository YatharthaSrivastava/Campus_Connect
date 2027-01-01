'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from 'firebase/auth';
import { authAPI } from '@/lib/apiClient';
import { disconnectSocket } from '@/lib/socket';
import {
  getFirebaseAuth,
  googleProvider,
  isFirebaseClientConfigured,
} from '@/lib/firebaseClient';
import { User } from '@/types';

export interface RegisterResult {
  requiresVerification: boolean;
  email: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  firebaseEnabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (collegeName?: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    fullName: string,
    collegeName?: string
  ) => Promise<RegisterResult>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeUser(raw: Record<string, unknown> | null): User | null {
  if (!raw) return null;
  const idStr = String(raw.id || raw._id || '');
  return {
    ...(raw as unknown as User),
    id: idStr,
    _id: idStr,
  };
}

function mapFirebaseErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please log in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Auth settings yet.';
    default:
      return (
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Authentication failed. Please try again.'
      );
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const firebaseEnabled = isFirebaseClientConfigured();

  useEffect(() => {
    const storedToken = localStorage.getItem('cc_token');
    const storedUser = localStorage.getItem('cc_user');
    let needsRefresh = false;
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        const parsed = JSON.parse(storedUser) as Record<string, unknown>;
        const normalized = normalizeUser(parsed);
        setUser(normalized);
        if (!normalized?.uniqueId) {
          needsRefresh = true;
        }
      } catch {
        localStorage.removeItem('cc_token');
        localStorage.removeItem('cc_user');
      }
    }
    setIsLoading(false);
    if (needsRefresh) {
      authAPI
        .getMe()
        .then((res) => {
          const updatedUser = res.data?.data || res.data;
          if (updatedUser) {
            const safeUser = normalizeUser(updatedUser);
            setUser(safeUser);
            localStorage.setItem('cc_user', JSON.stringify(safeUser));
          }
        })
        .catch(() => {});
    }
  }, []);

  const persistSession = useCallback((authToken: string, rawUser: Record<string, unknown>) => {
    disconnectSocket();
    setToken(authToken);
    localStorage.setItem('cc_token', authToken);
    const safeUser = normalizeUser(rawUser);
    setUser(safeUser);
    localStorage.setItem('cc_user', JSON.stringify(safeUser));
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authAPI.getMe();
      const updatedUser = res.data?.data || res.data;
      if (updatedUser) {
        const safeUser = normalizeUser(updatedUser);
        setUser(safeUser);
        localStorage.setItem('cc_user', JSON.stringify(safeUser));
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        setUser(null);
        setToken(null);
        localStorage.removeItem('cc_token');
        localStorage.removeItem('cc_user');
        disconnectSocket();
      } else {
        console.warn('refreshUser error:', err);
      }
    }
  }, []);

  const register = useCallback(
    async (
      email: string,
      password: string,
      fullName: string,
      collegeName?: string
    ): Promise<RegisterResult> => {
      const cleanEmail = email.trim().toLowerCase();
      const rawCollege = (collegeName || '').trim();
      if (!rawCollege) {
        throw new Error('Please select or enter your college / university name.');
      }

      const auth = getFirebaseAuth();

      if (auth) {
        // Verify college name via backend (list check or Gemini AI) BEFORE creating the Firebase account
        let resolvedCollege = rawCollege;
        try {
          const checkRes = await authAPI.verifyCollege(rawCollege);
          const checkData = checkRes.data?.data;
          if (checkData?.normalizedName) {
            resolvedCollege = checkData.normalizedName;
          }
        } catch (verifyErr) {
          throw new Error(mapFirebaseErrorMessage(verifyErr));
        }

        try {
          const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          if (fullName.trim()) {
            await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => {});
          }
          await sendEmailVerification(cred.user);
          // Persist verified college so login() sends it to /auth/verify after email confirmation
          try {
            localStorage.setItem(
              'cc_pending_college',
              JSON.stringify({ email: cleanEmail, collegeName: resolvedCollege })
            );
          } catch {
            // ignore storage errors
          }
          // Sign out immediately so unverified users cannot bypass verification
          await signOut(auth).catch(() => {});
          return { requiresVerification: true, email: cleanEmail };
        } catch (err) {
          throw new Error(mapFirebaseErrorMessage(err));
        }
      }

      // Fallback to direct Express + bcrypt registration when Firebase client isn't configured
      const res = await authAPI.register({
        email: cleanEmail,
        password,
        fullName,
        collegeName: rawCollege,
      });

      const responseData = res.data?.data || res.data;
      const authToken: string | undefined = responseData?.token;
      const newUser = responseData?.user;

      if (!authToken || !newUser) {
        throw new Error('Unexpected response from server during registration.');
      }

      persistSession(authToken, newUser);
      return { requiresVerification: false, email: cleanEmail };
    },
    [persistSession]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const auth = getFirebaseAuth();

      if (auth) {
        try {
          const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
          await cred.user.reload();

          if (!cred.user.emailVerified) {
            await signOut(auth).catch(() => {});
            const err = new Error(
              'Please verify your email address before signing in. Check your inbox (and spam folder).'
            ) as Error & { code?: string };
            err.code = 'EMAIL_NOT_VERIFIED';
            throw err;
          }

          let pendingCollege: string | undefined;
          try {
            const rawPending = localStorage.getItem('cc_pending_college');
            if (rawPending) {
              const parsed = JSON.parse(rawPending) as { email?: string; collegeName?: string };
              if (parsed.email === cleanEmail && parsed.collegeName) {
                pendingCollege = parsed.collegeName;
              }
            }
          } catch {
            // ignore storage errors
          }

          const idToken = await cred.user.getIdToken(true);
          const res = await authAPI.verify({
            idToken,
            email: cleanEmail,
            fullName: cred.user.displayName || undefined,
            collegeName: pendingCollege,
          });
          if (pendingCollege) {
            try {
              localStorage.removeItem('cc_pending_college');
            } catch {
              // ignore
            }
          }
          const responseData = res.data?.data || res.data;
          if (!responseData?.token || !responseData?.user) {
            throw new Error('Unexpected response from server during sign-in.');
          }
          persistSession(responseData.token, responseData.user);
          return;
        } catch (fbErr: unknown) {
          const fbCode = (fbErr as { code?: string })?.code || '';
          if (fbCode === 'EMAIL_NOT_VERIFIED') {
            throw fbErr;
          }
          // Allow existing pre-Firebase bcrypt accounts to keep logging in seamlessly
          if (
            fbCode === 'auth/user-not-found' ||
            fbCode === 'auth/invalid-credential' ||
            fbCode === 'auth/wrong-password'
          ) {
            try {
              const legacyRes = await authAPI.login({ email: cleanEmail, password });
              const legacyData = legacyRes.data?.data || legacyRes.data;
              if (legacyData?.token && legacyData?.user) {
                persistSession(legacyData.token, legacyData.user);
                return;
              }
            } catch {
              // Fall through to Firebase invalid-credential error message
            }
          }
          throw new Error(mapFirebaseErrorMessage(fbErr));
        }
      }

      const res = await authAPI.login({
        email: cleanEmail,
        password,
      });

      const responseData = res.data?.data || res.data;
      const authToken: string | undefined = responseData?.token;
      const loggedInUser = responseData?.user;

      if (!authToken || !loggedInUser) {
        throw new Error('Unexpected response from server during login.');
      }

      persistSession(authToken, loggedInUser);
    },
    [persistSession]
  );

  const loginWithGoogle = useCallback(
    async (collegeName?: string) => {
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error(
          'Google Sign-In is not configured yet. Please add NEXT_PUBLIC_FIREBASE_* keys.'
        );
      }
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const idToken = await cred.user.getIdToken(true);
        const res = await authAPI.verify({
          idToken,
          email: cred.user.email || undefined,
          fullName: cred.user.displayName || undefined,
          collegeName: collegeName?.trim() || undefined,
        });
        const responseData = res.data?.data || res.data;
        if (!responseData?.token || !responseData?.user) {
          throw new Error('Unexpected response from server during Google sign-in.');
        }
        persistSession(responseData.token, responseData.user);
      } catch (err) {
        throw new Error(mapFirebaseErrorMessage(err));
      }
    },
    [persistSession]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Please enter your email address first.');
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        'Password reset emails are not configured yet. Please contact support or configure Firebase Auth.'
      );
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  }, []);

  const resendVerificationEmail = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Email verification is not configured yet.');
    }
    if (!cleanEmail || !password) {
      throw new Error('Enter your email and password to resend the verification link.');
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
      }
      await signOut(auth).catch(() => {});
    } catch (err) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  }, []);

  const logout = useCallback(() => {
    const auth = getFirebaseAuth();
    if (auth) {
      signOut(auth).catch(() => {});
    }
    disconnectSocket();
    setUser(null);
    setToken(null);
    localStorage.removeItem('cc_token');
    localStorage.removeItem('cc_user');
    window.location.href = '/login';
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user && !!token,
        firebaseEnabled,
        login,
        loginWithGoogle,
        register,
        sendPasswordReset,
        resendVerificationEmail,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
