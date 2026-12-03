import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';

export type UserRole = 'Administrator' | 'Petugas Akademik' | 'Viewer';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  canWrite: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  switchDemoRole: (role: UserRole) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const bootstrapSession = useCallback(async () => {
    const existingToken = localStorage.getItem('smart_academic_token');
    if (existingToken) {
      try {
        const res = await api.get<{ user: AuthUser }>('/auth/me');
        setUser(res.data.user);
        setLoading(false);
        return;
      } catch {
        localStorage.removeItem('smart_academic_token');
      }
    }

    // Initialize default Administrator demo JWT session so live workspace is immediately accessible
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/demo-session', {
        role: 'Administrator',
      });
      localStorage.setItem('smart_academic_token', res.data.token);
      setUser(res.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', {
      email,
      password,
    });
    localStorage.setItem('smart_academic_token', res.data.token);
    setUser(res.data.user);
  };

  const switchDemoRole = async (role: UserRole) => {
    const res = await api.post<{ token: string; user: AuthUser }>('/auth/demo-session', { role });
    localStorage.setItem('smart_academic_token', res.data.token);
    setUser(res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('smart_academic_token');
    setUser(null);
  };

  const canWrite = user?.role === 'Administrator' || user?.role === 'Petugas Akademik';
  const isAdmin = user?.role === 'Administrator';

  return (
    <AuthContext.Provider
      value={{ user, loading, canWrite, isAdmin, login, switchDemoRole, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
