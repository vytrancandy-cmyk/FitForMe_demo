// SIMULATED THIRD-PARTY: Email Service (C-08).
// FitForMe never runs a mail server; it asks this service to deliver messages.
// Delivered mail lands in a mock inbox viewable at #/mailbox.
import { load, save, uid, latency } from '../core/util.js';

const KEY = 'ffm.ext.email';
let outbox = load(KEY, []);

export const EmailService = {
  name: 'Email Service (simulated)',
  /** Queue and "deliver" a message. Resolves once the provider accepts it. */
  async send({ to, subject, text, link, linkLabel }) {
    await latency(150, 400);
    const msg = { id: uid('mail'), to, subject, text, link, linkLabel, sentAt: Date.now(), read: false };
    outbox = [msg, ...load(KEY, [])].slice(0, 100);
    save(KEY, outbox);
    window.dispatchEvent(new CustomEvent('ffm:email', { detail: msg }));
    return { accepted: true, id: msg.id };
  },
  list: () => (outbox = load(KEY, [])),
  markRead(id) {
    outbox = load(KEY, []).map((m) => (m.id === id ? { ...m, read: true } : m));
    save(KEY, outbox);
  },
  clear() {
    outbox = [];
    save(KEY, outbox);
  },
  unreadFor: (email) => load(KEY, []).filter((m) => m.to === email && !m.read).length,
};
