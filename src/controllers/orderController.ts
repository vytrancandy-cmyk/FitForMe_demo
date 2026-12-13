import type { CartItem, Order, OrderStatus, ShippingDetails, Size } from '../models/types';
import { getState, setState, type DBState } from '../models/db';
import { demoHash } from '../utils/hash';
import { t } from '../i18n';

export const PAYMENT_TIMEOUT_MS = 30 * 60 * 1000; // FR-60
const GATEWAY_SECRET = 'demo-gateway-shared-secret';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  'Pending payment': 'Pending payment',
  Confirmed: 'Confirmed',
  'In production': 'In production',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

export const STATUS_FLOW: OrderStatus[] = ['Confirmed', 'In production', 'Shipped', 'Delivered'];

export function nextStatus(s: OrderStatus): OrderStatus | null {
  const i = STATUS_FLOW.indexOf(s);
  if (i < 0 || i === STATUS_FLOW.length - 1) return null; // Pending payment, Delivered, Cancelled → no updates (FR-71)
  return STATUS_FLOW[i + 1];
}

type ComboKey = string;
const keyOf = (gid: string, cid: string, size: Size): ComboKey => `${gid}|${cid}|${size}`;

/** Returns the ids of items that cannot be supplied (inactive garment or not enough stock). */
export function outOfStockItems(s: DBState, items: CartItem[]): string[] {
  const need = new Map<ComboKey, number>();
  for (const it of items) need.set(keyOf(it.garmentId, it.colourId, it.size), (need.get(keyOf(it.garmentId, it.colourId, it.size)) ?? 0) + it.quantity);
  return items
    .filter((it) => {
      const g = s.garments.find((x) => x.id === it.garmentId);
      if (!g || !g.active) return true;
      const have = g.stock[it.colourId]?.[it.size] ?? 0;
      return (need.get(keyOf(it.garmentId, it.colourId, it.size)) ?? 0) > have;
    })
    .map((it) => it.id);
}

function applyStock(s: DBState, items: CartItem[], sign: 1 | -1): DBState['garments'] {
  return s.garments.map((g) => {
    const mine = items.filter((i) => i.garmentId === g.id);
    if (!mine.length) return g;
    const stock = structuredClone(g.stock);
    for (const i of mine) {
      stock[i.colourId] = stock[i.colourId] ?? {};
      stock[i.colourId][i.size] = Math.max(0, (stock[i.colourId][i.size] ?? 0) + sign * i.quantity);
    }
    return { ...g, stock };
  });
}

function nextOrderId(s: DBState): string {
  const max = s.orders.reduce((m, o) => Math.max(m, Number(o.id.split('-').pop()) || 0), 4800);
  return `FFM-2026-${max + 1}`;
}

export type CreateOrderResult = { ok: true; order: Order } | { ok: false; reason: 'unverified' | 'empty' | 'stock'; itemIds?: string[] };

/** UC-07 steps 1–3: verification check, atomic stock check + reservation (C-09), order creation. */
export function createOrder(userId: string): CreateOrderResult {
  let result: CreateOrderResult = { ok: false, reason: 'empty' };
  setState((s) => {
    const user = s.users.find((u) => u.id === userId);
    const items = s.carts[userId] ?? [];
    if (!user || !user.verified) {
      result = { ok: false, reason: 'unverified' };
      return s;
    }
    if (!items.length) return s;
    const bad = outOfStockItems(s, items);
    if (bad.length) {
      result = { ok: false, reason: 'stock', itemIds: bad };
      return s; // reserve nothing
    }
    const now = new Date().toISOString();
    const order: Order = {
      id: nextOrderId(s),
      userId,
      customerName: user.fullName,
      email: user.email,
      items: structuredClone(items),
      total: items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
      createdAt: now,
      status: 'Pending payment',
      paymentStatus: 'Awaiting payment',
      timeline: [{ status: 'Pending payment', at: now, source: 'Customer (order placed)' }],
      refundRequests: [],
    };
    result = { ok: true, order };
    return { ...s, garments: applyStock(s, items, -1), orders: [order, ...s.orders] };
  });
  return result;
}

// ---------------- Simulated Payment Gateway ----------------

export type GatewayOutcome = 'success' | 'failed' | 'cancelled';

export function signGatewayResult(orderId: string, outcome: GatewayOutcome): string {
  return demoHash(`${orderId}|${outcome}`, GATEWAY_SECRET);
}

export function saveShipping(orderId: string, shipping: ShippingDetails) {
  setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === orderId ? { ...o, shipping } : o)) }));
}

export type GatewayHandling =
  | { kind: 'confirmed'; order: Order }
  | { kind: 'payment-failed'; order: Order }
  | { kind: 'late-payment-refunded'; order: Order }
  | { kind: 'already-processed'; order: Order }
  | { kind: 'invalid-signature' }
  | { kind: 'not-found' };

/** FitForMe callback handler: verifies the signature (NFR-17) before changing anything. */
export function handleGatewayResult(orderId: string, outcome: string, sig: string): GatewayHandling {
  if (!['success', 'failed', 'cancelled'].includes(outcome) || sig !== signGatewayResult(orderId, outcome as GatewayOutcome)) {
    return { kind: 'invalid-signature' };
  }
  expirePendingOrders();
  let out: GatewayHandling = { kind: 'not-found' };
  setState((s) => {
    const o = s.orders.find((x) => x.id === orderId);
    if (!o) return s;
    const now = new Date().toISOString();
    const replace = (n: Order) => s.orders.map((x) => (x.id === n.id ? n : x));
    if (o.status === 'Pending payment') {
      if (outcome === 'success') {
        const n: Order = { ...o, status: 'Confirmed', paymentStatus: 'Paid', timeline: [...o.timeline, { status: 'Confirmed', at: now, source: 'Payment gateway' }] };
        out = { kind: 'confirmed', order: n };
        return { ...s, orders: replace(n), carts: { ...s.carts, [o.userId]: [] } }; // FR-57 empty cart
      }
      const n: Order = {
        ...o,
        status: 'Cancelled',
        paymentStatus: 'Failed',
        timeline: [...o.timeline, { status: 'Cancelled', at: now, source: 'Payment gateway', note: outcome === 'cancelled' ? 'Customer cancelled payment' : 'Payment failed' }],
      };
      out = { kind: 'payment-failed', order: n };
      return { ...s, orders: replace(n), garments: applyStock(s, o.items, 1) }; // FR-59 return stock, keep cart
    }
    if (o.status === 'Cancelled' && outcome === 'success' && o.refundRequests.length === 0) {
      // FR-60 late payment: stays cancelled, one full refund request
      const n: Order = { ...o, paymentStatus: 'Refund requested', refundRequests: [{ at: now, amount: o.total, reason: 'Payment arrived after the order expired' }] };
      out = { kind: 'late-payment-refunded', order: n };
      return { ...s, orders: replace(n) };
    }
    out = { kind: 'already-processed', order: o };
    return s;
  });
  return out;
}

/** FR-60 — cancel pending orders older than 30 minutes and release their stock. */
export function expirePendingOrders() {
  const now = Date.now();
  const s0 = getState();
  if (!s0.orders.some((o) => o.status === 'Pending payment' && now - +new Date(o.createdAt) > PAYMENT_TIMEOUT_MS)) return;
  setState((s) => {
    let garments = s.garments;
    const orders = s.orders.map((o) => {
      if (o.status !== 'Pending payment' || now - +new Date(o.createdAt) <= PAYMENT_TIMEOUT_MS) return o;
      garments = applyStock({ ...s, garments }, o.items, 1);
      return {
        ...o,
        status: 'Cancelled' as const,
        paymentStatus: 'Expired' as const,
        timeline: [...o.timeline, { status: 'Cancelled' as const, at: new Date().toISOString(), source: 'Automatic expiry', note: 'No payment result received within 30 minutes' }],
      };
    });
    return { ...s, orders, garments };
  });
}

/** Demo helper: move an order's creation time back so the 30-minute expiry can be observed immediately. */
export function simulateTimeout(orderId: string) {
  setState((s) => ({
    ...s,
    orders: s.orders.map((o) => (o.id === orderId ? { ...o, createdAt: new Date(Date.now() - PAYMENT_TIMEOUT_MS - 60000).toISOString() } : o)),
  }));
  expirePendingOrders();
}

// ---------------- Admin (UC-09) ----------------

export function advanceStatus(orderId: string, adminName: string): { ok: boolean; message: string } {
  let res = { ok: false, message: t('Could not update the status.') };
  setState((s) => {
    const o = s.orders.find((x) => x.id === orderId);
    if (!o) return s;
    const next = nextStatus(o.status);
    if (!next) return s; // atomic guard (C-10)
    const n: Order = { ...o, status: next, timeline: [...o.timeline, { status: next, at: new Date().toISOString(), source: `Admin · ${adminName}` }] };
    res = { ok: true, message: t('Status updated: {status}', { status: t(STATUS_LABEL[next]) }) };
    return { ...s, orders: s.orders.map((x) => (x.id === orderId ? n : x)) };
  });
  return res;
}

export function cancelOrder(orderId: string, adminName: string): { ok: boolean; message: string } {
  let res = { ok: false, message: t('Only orders in Confirmed status can be cancelled.') };
  setState((s) => {
    const o = s.orders.find((x) => x.id === orderId);
    if (!o || o.status !== 'Confirmed') return s;
    const now = new Date().toISOString();
    const n: Order = {
      ...o,
      status: 'Cancelled',
      paymentStatus: 'Refund requested',
      refundRequests: [...o.refundRequests, { at: now, amount: o.total, reason: 'Order cancelled by admin' }],
      timeline: [...o.timeline, { status: 'Cancelled', at: now, source: `Admin · ${adminName}`, note: 'Stock returned and refund request sent to the payment gateway' }],
    };
    res = { ok: true, message: t('Order {id} cancelled. Stock returned and refund requested.', { id: o.id }) };
    return { ...s, orders: s.orders.map((x) => (x.id === orderId ? n : x)), garments: applyStock(s, o.items, 1) };
  });
  return res;
}
