/** DATA ACCESS — accounts, sign-in failures and e-mail verification records (UC-01). */
import type { User, VerificationEmail } from '../../../shared/types';
import { read, write } from '../store';

export function findByEmail(email: string): User | undefined {
  return read().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

export function findById(id: string): User | undefined {
  return read().users.find((u) => u.id === id);
}

export function listUsers(): User[] {
  return read().users;
}

export function add(user: User): void {
  write((s) => ({ ...s, users: [...s.users, user] }));
}

export function markVerified(userId: string): void {
  write((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, verified: true } : u)) }));
}

// ---- failed sign-in attempts (NFR-06) ----

export function loginFailures(emailKey: string): string[] {
  return read().loginFailures[emailKey] ?? [];
}

export function setLoginFailures(emailKey: string, failures: string[]): void {
  write((s) => ({ ...s, loginFailures: { ...s.loginFailures, [emailKey]: failures } }));
}

// ---- verification links (FR-06, FR-07) ----

export function saveVerification(mail: VerificationEmail): void {
  write((s) => ({ ...s, emails: [mail, ...s.emails] }));
}

/** All verification e-mails, newest first (shown in the demo inbox). */
export function listVerifications(): VerificationEmail[] {
  return read().emails;
}

export function latestVerification(userId: string): VerificationEmail | undefined {
  return read().emails.find((m) => m.userId === userId);
}

export function findVerificationByToken(token: string): VerificationEmail | undefined {
  return read().emails.find((m) => m.token === token);
}

export function updateVerification(id: string, changes: Partial<VerificationEmail>): void {
  write((s) => ({ ...s, emails: s.emails.map((m) => (m.id === id ? { ...m, ...changes } : m)) }));
}
