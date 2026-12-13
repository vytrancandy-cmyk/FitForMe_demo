import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '../../models/types';
import { useDb } from '../../models/db';
import { endSession, readSession, touchSession } from '../authController';

interface AuthValue {
  user: User | null;
  refresh: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const users = useDb((s) => s.users);
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => readSession()?.userId ?? null);

  const refresh = useCallback(() => setSessionUserId(readSession()?.userId ?? null), []);
  const logout = useCallback(() => {
    endSession();
    setSessionUserId(null);
  }, []);

  // NFR-07: end the session after 60 minutes of inactivity.
  useEffect(() => {
    const onActivity = () => touchSession();
    const events = ['pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      if (sessionUserId && !readSession()) setSessionUserId(null);
    }, 30000);
    const onStorage = (e: StorageEvent) => e.key === 'ffm.session' && refresh();
    window.addEventListener('storage', onStorage);
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, [sessionUserId, refresh]);

  const user = sessionUserId ? users.find((u) => u.id === sessionUserId) ?? null : null;

  return <AuthContext.Provider value={{ user, refresh, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
