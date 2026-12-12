// SIMULATED THIRD-PARTY: Payment Gateway ("VNPay Sandbox"-style hosted checkout).
// FitForMe redirects the customer here (C-05). Delivery and payment details are entered on the
// gateway's own page (#/gateway), never inside FitForMe (C-03, outside PCI DSS scope).
// Results are delivered to the merchant through a signed callback (HMAC-SHA256, NFR-17).
import { load, save, uid, latency } from '../core/util.js';
import { hmac, randomToken } from './crypto.js';

const KEY = 'ffm.ext.gateway';
/** Shared secret provisioned to the merchant (FitForMe) when the account was set up. */
export const MERCHANT_SECRET = 'ffm_sandbox_shared_secret_2026';

let state = load(KEY, { sessions: {}, refunds: [] });
const persist = () => save(KEY, state);
let merchantWebhook = null;

export const PaymentGateway = {
  name: 'Payment Gateway (simulated sandbox)',
  /** Merchant registers its callback endpoint. */
  registerWebhook(fn) {
    merchantWebhook = fn;
  },

  async createSession({ orderId, amount, currency = 'VND', returnUrl, description }) {
    await latency(100, 250);
    state = load(KEY, state);
    const id = `ps_${randomToken(8)}`;
    state.sessions[id] = { id, orderId, amount, currency, returnUrl, description, status: 'open', createdAt: Date.now(), transactionId: null };
    persist();
    return { sessionId: id, redirectUrl: `#/gateway?session=${id}` };
  },

  getSession(id) {
    state = load(KEY, state);
    return state.sessions[id] || null;
  },

  /**
   * Customer completes (or abandons) the hosted payment page.
   * @param {'success'|'failed'|'cancelled'} outcome
   * @param {{delivery?:object, method?:string, tamper?:boolean}} opts tamper = demo of a forged result
   */
  async complete(sessionId, outcome, { delivery, method, tamper = false } = {}) {
    await latency(400, 900);
    state = load(KEY, state);
    const s = state.sessions[sessionId];
    if (!s) throw new Error('Unknown payment session');
    if (s.status !== 'open') return { returnUrl: s.returnUrl, already: true };
    s.status = outcome;
    s.completedAt = Date.now();
    s.method = method;
    if (outcome === 'success') s.transactionId = `txn_${randomToken(6)}`;
    persist();
    const result = {
      sessionId,
      orderId: s.orderId,
      amount: s.amount,
      currency: s.currency,
      outcome,
      transactionId: s.transactionId,
      method,
      delivery: delivery || null,
      completedAt: s.completedAt,
    };
    const payload = JSON.stringify(result);
    let signature = await hmac(MERCHANT_SECRET, payload);
    if (tamper) signature = signature.replace(/^./, (c) => (c === 'a' ? 'b' : 'a')); // forged / corrupted signature
    // Deliver the server-to-server callback.
    try {
      await merchantWebhook?.(payload, signature);
    } catch (e) {
      console.warn('[Gateway] merchant callback failed', e);
    }
    return { returnUrl: s.returnUrl };
  },

  /** Merchant asks for a full refund. Idempotent per transaction (FR-60: one refund per payment). */
  async requestRefund({ orderId, transactionId, amount, reason }) {
    await latency(150, 350);
    state = load(KEY, state);
    const existing = state.refunds.find((r) => r.transactionId === transactionId);
    if (existing) return existing;
    const refund = { id: uid('rf'), orderId, transactionId, amount, reason, status: 'Processed', at: Date.now() };
    state.refunds.unshift(refund);
    persist();
    return refund;
  },
  refunds: () => load(KEY, state).refunds,
  reset() {
    state = { sessions: {}, refunds: [] };
    persist();
  },
};
