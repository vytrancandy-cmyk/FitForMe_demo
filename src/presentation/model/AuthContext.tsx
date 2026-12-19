/** PRESENTATION — client Model: who is signed in. */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '../../shared/types';
import { apiClient } from '../api/apiClient';
import { useUser } from './serverData';

interface AuthValue {
  user: User | null;
  refresh: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => apiClient.session.currentUserId());

  const refresh = useCallback(() => setSessionUserId(apiClient.session.currentUserId()), []);
  const logout = useCallback(() => {
    apiClient.session.signOut();
    setSessionUserId(null);
  }, []);

  // NFR-07: end the session after 60 minutes of inactivity.
  useEffect(() => {
    const onActivity = () => apiClient.session.touch();
    const events = ['pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      if (sessionUserId && !apiClient.session.currentUserId()) setSessionUserId(null);
    }, 30000);
    const onStorage = (e: StorageEvent) => e.key === apiClient.session.storageKey && refresh();
    window.addEventListener('storage', onStorage);
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, [sessionUserId, refresh]);

  const user = useUser(sessionUserId) ?? null;

  return <AuthContext.Provider value={{ user, refresh, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
