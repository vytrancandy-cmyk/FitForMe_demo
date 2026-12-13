import type { User, VerificationEmail } from '../models/types';
import { getState, setState } from '../models/db';
import { demoHash, uid } from '../utils/hash';
import { t, tn } from '../i18n';

const SESSION_KEY = 'ffm.session';
const INACTIVITY_MS = 60 * 60 * 1000; // NFR-07
const LOCK_WINDOW_MS = 15 * 60 * 1000; // NFR-06
const MAX_FAILURES = 5;
const RESEND_COOLDOWN_MS = 60 * 1000; // FR-08
const LINK_TTL_MS = 24 * 3600 * 1000; // FR-07

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

function startSession(userId: string) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, lastActive: Date.now() }));
}

export function endSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function findUserByEmail(email: string): User | undefined {
  return getState().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

export function passwordRules(pw: string) {
  return {
    length: pw.length >= 8,
    letter: /[A-Za-zÀ-ỹ]/.test(pw),
    digit: /\d/.test(pw),
  };
}

export type LoginResult = { ok: true; user: User } | { ok: false; error: string; locked?: boolean };

export async function login(email: string, password: string): Promise<LoginResult> {
  await wait(500);
  const key = email.trim().toLowerCase();
  const now = Date.now();
  const recent = (getState().loginFailures[key] ?? []).filter((t) => now - +new Date(t) < LOCK_WINDOW_MS);
  if (recent.length >= MAX_FAILURES) {
    const unlockAt = +new Date(recent[0]) + LOCK_WINDOW_MS;
    const mins = Math.ceil((unlockAt - now) / 60000);
    return { ok: false, locked: true, error: tn(mins, 'Account temporarily locked after 5 failed sign-in attempts. Please try again in {n} minute.', 'Account temporarily locked after 5 failed sign-in attempts. Please try again in {n} minutes.') };
  }
  const user = findUserByEmail(email);
  if (!user || user.passwordHash !== demoHash(password)) {
    setState((s) => ({ ...s, loginFailures: { ...s.loginFailures, [key]: [...recent, new Date().toISOString()] } }));
    const left = MAX_FAILURES - recent.length - 1;
    return {
      ok: false,
      error: left > 0 ? tn(left, 'Incorrect email or password. {n} attempt remaining.', 'Incorrect email or password. {n} attempts remaining.') : t('Account locked for 15 minutes after 5 failed sign-in attempts.'),
    };
  }
  setState((s) => ({ ...s, loginFailures: { ...s.loginFailures, [key]: [] } }));
  startSession(user.id);
  return { ok: true, user };
}

export type RegisterResult =
  | { ok: true; user: User; email: VerificationEmail }
  | { ok: false; fieldErrors?: Record<string, string>; error?: string; emailTaken?: boolean };

export async function register(input: { fullName: string; email: string; password: string; confirm: string; consent: boolean }): Promise<RegisterResult> {
  const fieldErrors: Record<string, string> = {};
  if (!input.fullName.trim()) fieldErrors.fullName = t('Please enter your full name.');
  if (!EMAIL_RE.test(input.email.trim())) fieldErrors.email = t('Please enter a valid email address.');
  const r = passwordRules(input.password);
  if (!r.length || !r.letter || !r.digit) fieldErrors.password = t('Password must be at least 8 characters and include a letter and a number.');
  // FR-03: an empty confirmation is its own error, not just a mismatch
  if (!input.confirm) fieldErrors.confirm = t('Please confirm your password.');
  else if (input.confirm !== input.password) fieldErrors.confirm = t('Passwords do not match.');
  if (!input.consent) fieldErrors.consent = t('You must agree to the Terms and Privacy Policy.');
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  if (findUserByEmail(input.email)) {
    return { ok: false, emailTaken: true, fieldErrors: { email: t('This email is already registered. Sign in or reset your password.') } };
  }
  await wait(700);
  // Demo hook for AF3 / FR-10: a name containing "#fail" simulates a server failure.
  if (input.fullName.includes('#fail')) return { ok: false, error: t('We couldn’t create your account right now. Please try again.') };
  const user: User = {
    id: 'u_' + uid(),
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    passwordHash: demoHash(input.password),
    role: 'customer',
    verified: false,
    createdAt: new Date().toISOString(),
  };
  setState((s) => ({ ...s, users: [...s.users, user] }));
  const email = sendVerificationEmail(user);
  startSession(user.id);
  return { ok: true, user, email };
}

/** Simulated Email Service: the message lands in the in-app demo inbox. */
function sendVerificationEmail(user: User): VerificationEmail {
  const now = Date.now();
  const mail: VerificationEmail = {
    id: 'm_' + uid(),
    userId: user.id,
    to: user.email,
    token: uid('vt_') + uid(),
    sentAt: new Date(now).toISOString(),
    expiresAt: new Date(now + LINK_TTL_MS).toISOString(),
    used: false,
  };
  setState((s) => ({ ...s, emails: [mail, ...s.emails] }));
  return mail;
}

export function resendCooldownLeft(userId: string): number {
  const last = getState().emails.find((m) => m.userId === userId);
  if (!last) return 0;
  return Math.max(0, RESEND_COOLDOWN_MS - (Date.now() - +new Date(last.sentAt)));
}

export function resendVerification(userId: string): { ok: boolean; message: string } {
  const user = getState().users.find((u) => u.id === userId);
  if (!user) return { ok: false, message: t('Account not found.') };
  if (user.verified) return { ok: false, message: t('This email is already verified.') };
  const left = resendCooldownLeft(userId);
  if (left > 0) return { ok: false, message: t('Please wait {s} seconds before resending.', { s: Math.ceil(left / 1000) }) };
  sendVerificationEmail(user);
  return { ok: true, message: t('A new verification email has been sent to {email}.', { email: user.email }) };
}

export type VerifyResult = { status: 'verified' | 'expired' | 'used' | 'invalid'; userId?: string };

export function verifyToken(token: string): VerifyResult {
  const mail = getState().emails.find((m) => m.token === token);
  if (!mail) return { status: 'invalid' };
  if (mail.used) return { status: 'used', userId: mail.userId };
  if (Date.now() > +new Date(mail.expiresAt)) return { status: 'expired', userId: mail.userId };
  setState((s) => ({
    ...s,
    emails: s.emails.map((m) => (m.id === mail.id ? { ...m, used: true } : m)),
    users: s.users.map((u) => (u.id === mail.userId ? { ...u, verified: true } : u)),
  }));
  return { status: 'verified', userId: mail.userId };
}

/** Demo helper so testers can see the "expired link" path (AF5). */
export function expireEmail(id: string) {
  setState((s) => ({ ...s, emails: s.emails.map((m) => (m.id === id ? { ...m, expiresAt: new Date(Date.now() - 1000).toISOString() } : m)) }));
}
