'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { authAPI } from '@/lib/apiClient';
import { disconnectSocket } from '@/lib/socket';
import { User } from '@/types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string, collegeName?: string) => Promise<void>;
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('cc_token');
    const storedUser = localStorage.getItem('cc_user');
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        const parsed = JSON.parse(storedUser) as Record<string, unknown>;
        setUser(normalizeUser(parsed));
      } catch {
        localStorage.removeItem('cc_token');
        localStorage.removeItem('cc_user');
      }
    }
    setIsLoading(false);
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
    async (email: string, password: string, fullName: string, collegeName?: string) => {
      const res = await authAPI.register({
        email,
        password,
        fullName,
        collegeName,
      });

      const responseData = res.data?.data || res.data;
      const authToken: string | undefined = responseData?.token;
      const newUser = responseData?.user;

      if (!authToken || !newUser) {
        throw new Error('Unexpected response from server during registration.');
      }

      disconnectSocket();
      setToken(authToken);
      localStorage.setItem('cc_token', authToken);

      const safeUser = normalizeUser(newUser);
      setUser(safeUser);
      localStorage.setItem('cc_user', JSON.stringify(safeUser));
    },
    []
  );

  const login = useCallback(async (email: string, password: string) => {
    const res = await authAPI.login({
      email,
      password,
    });

    const responseData = res.data?.data || res.data;
    const authToken: string | undefined = responseData?.token;
    const loggedInUser = responseData?.user;

    if (!authToken || !loggedInUser) {
      throw new Error('Unexpected response from server during login.');
    }

    disconnectSocket();
    setToken(authToken);
    localStorage.setItem('cc_token', authToken);

    const safeUser = normalizeUser(loggedInUser);
    setUser(safeUser);
    localStorage.setItem('cc_user', JSON.stringify(safeUser));
  }, []);

  const logout = useCallback(() => {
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
        login,
        register,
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
