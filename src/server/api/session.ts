/**
 * API — sign-in sessions. A real server would issue a session cookie; the demo keeps the
 * session in localStorage and ends it after 60 minutes of inactivity (NFR-07).
 */
const SESSION_KEY = 'ffm.session';
const INACTIVITY_MS = 60 * 60 * 1000; // NFR-07

export interface Session {
  userId: string;
  lastActive: number;
}

export function readSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as Session | null;
    if (!s) return null;
    if (Date.now() - s.lastActive > INACTIVITY_MS) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function touchSession() {
  const s = readSession();
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, lastActive: Date.now() }));
}

export function startSession(userId: string) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, lastActive: Date.now() }));
}

export function endSession() {
  localStorage.removeItem(SESSION_KEY);
}

/** Storage key the browser watches to notice sign-in or sign-out in another tab. */
export const SESSION_STORAGE_KEY = SESSION_KEY;
