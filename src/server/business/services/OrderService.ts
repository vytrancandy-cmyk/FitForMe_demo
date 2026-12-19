/**
 * BUSINESS — Order Service: order creation and every status change (UC-07, UC-09).
 * It is the only service that changes an order's status (C-10), and it coordinates the
 * Inventory System, Payment Service and Cart Service for Place Order, payment results,
 * order expiry and Admin cancellation. Each of those runs as one transaction.
 */
import type { CartItem, Order, ShippingDetails } from '../../../shared/types';
import { PAYMENT_TIMEOUT_MS, STATUS_LABEL, nextStatus } from '../../../shared/rules/orderStatus';
import { t } from '../../../shared/i18n';
import { transaction } from '../../data/store';
import * as orders from '../../data/repositories/OrderRepository';
import * as auditLog from '../../data/repositories/AuditLogRepository';
import * as accounts from '../../data/repositories/AccountRepository';
import { inventorySystem, type StockLine } from '../../integration/InventorySystem';
import * as cartService from './CartService';
import * as paymentService from './PaymentService';

const stockLines = (items: CartItem[]): StockLine[] => items.map((i) => ({ garmentId: i.garmentId, colourId: i.colourId, size: i.size, quantity: i.quantity }));

const saved = (id: string) => orders.find(id)!;

export function listOrders(): Order[] {
  return orders.list();
}

export function getOrder(id: string): Order | undefined {
  return orders.find(id);
}

/** Ids of cart items that cannot be supplied right now (FR-53, FR-54). */
export function checkStock(items: CartItem[]): string[] {
  return inventorySystem.findUnavailable(items);
}

export type CreateOrderResult =
  | { ok: true; order: Order; redirectUrl: string }
  | { ok: false; reason: 'unverified' | 'empty' | 'stock'; itemIds?: string[] };

/** UC-07 steps 1–4: verification check, atomic stock check + reservation (C-09), order creation, payment session. */
export function createOrder(userId: string): CreateOrderResult {
  return transaction((): CreateOrderResult => {
    const user = accounts.findById(userId);
    if (!user || !user.verified) return { ok: false, reason: 'unverified' }; // FR-08
    const items = cartService.getCart(userId);
    if (!items.length) return { ok: false, reason: 'empty' };
    const bad = inventorySystem.findUnavailable(items);
    if (bad.length) return { ok: false, reason: 'stock', itemIds: bad }; // reserve nothing (FR-54)
    inventorySystem.reserve(stockLines(items));
    const now = new Date().toISOString();
    const id = orders.nextId();
    orders.insert({
      id,
      userId,
      customerName: user.fullName,
      email: user.email,
      items: structuredClone(items),
      total: items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
      createdAt: now,
      status: 'Pending payment',
      paymentStatus: 'Awaiting payment',
      refundRequests: [],
    });
    auditLog.append(id, { status: 'Pending payment', at: now, source: 'Customer (order placed)' });
    const order = saved(id);
    return { ok: true, order, redirectUrl: paymentService.openPaymentSession(order.id, order.total) };
  });
}

/** Delivery details entered on the Payment Gateway, reported back with the order (C-03). */
export function saveShipping(orderId: string, shipping: ShippingDetails) {
  const o = orders.find(orderId);
  if (o) orders.update({ ...o, shipping });
}

export type GatewayHandling =
  | { kind: 'confirmed'; order: Order }
  | { kind: 'payment-failed'; order: Order }
  | { kind: 'late-payment-refunded'; order: Order }
  | { kind: 'already-processed'; order: Order }
  | { kind: 'invalid-signature' }
  | { kind: 'not-found' };

/** UC-07 steps 6–7: handle the gateway's result. The signature is verified before anything changes (NFR-17). */
export function handleGatewayResult(orderId: string, outcome: string, sig: string): GatewayHandling {
  if (!paymentService.verifyPaymentResult(orderId, outcome, sig)) return { kind: 'invalid-signature' };
  expirePendingOrders();
  return transaction((): GatewayHandling => {
    const o = orders.find(orderId);
    if (!o) return { kind: 'not-found' };
    const now = new Date().toISOString();
    if (o.status === 'Pending payment') {
      if (outcome === 'success') {
        orders.update({ ...o, status: 'Confirmed', paymentStatus: 'Paid' });
        auditLog.append(o.id, { status: 'Confirmed', at: now, source: 'Payment gateway' });
        cartService.clearCart(o.userId); // FR-57
        return { kind: 'confirmed', order: saved(o.id) };
      }
      orders.update({ ...o, status: 'Cancelled', paymentStatus: 'Failed' });
      auditLog.append(o.id, { status: 'Cancelled', at: now, source: 'Payment gateway', note: outcome === 'cancelled' ? 'Customer cancelled payment' : 'Payment failed' });
      inventorySystem.release(stockLines(o.items)); // FR-59: return stock, keep the cart
      return { kind: 'payment-failed', order: saved(o.id) };
    }
    if (o.status === 'Cancelled' && outcome === 'success' && o.refundRequests.length === 0) {
      // FR-60 late payment: the order stays cancelled and gets exactly one full refund request
      const refund = paymentService.requestRefund(o.id, o.total, 'Payment arrived after the order expired');
      orders.update({ ...o, paymentStatus: 'Refund requested', refundRequests: [refund] });
      return { kind: 'late-payment-refunded', order: saved(o.id) };
    }
    return { kind: 'already-processed', order: o };
  });
}

/** FR-60 — cancel pending orders older than 30 minutes and release their stock. Run by the order expiry job. */
export function expirePendingOrders() {
  const now = Date.now();
  const expired = orders.list().filter((o) => o.status === 'Pending payment' && now - +new Date(o.createdAt) > PAYMENT_TIMEOUT_MS);
  if (!expired.length) return;
  transaction(() => {
    for (const o of expired) {
      inventorySystem.release(stockLines(o.items));
      orders.update({ ...o, status: 'Cancelled', paymentStatus: 'Expired' });
      auditLog.append(o.id, { status: 'Cancelled', at: new Date().toISOString(), source: 'Automatic expiry', note: 'No payment result received within 30 minutes' });
    }
  });
}

/** Demo helper: move an order's creation time back so the 30-minute expiry can be observed immediately. */
export function simulateTimeout(orderId: string) {
  const o = orders.find(orderId);
  if (o) orders.update({ ...o, createdAt: new Date(Date.now() - PAYMENT_TIMEOUT_MS - 60000).toISOString() });
  expirePendingOrders();
}

// ---------------- Admin (UC-09) ----------------

/** FR-71: move a paid order one step along Confirmed → In production → Shipped → Delivered. */
export function advanceStatus(orderId: string, adminName: string): { ok: boolean; message: string } {
  return transaction(() => {
    const o = orders.find(orderId);
    const next = o ? nextStatus(o.status) : null;
    if (!o || !next) return { ok: false, message: t('Could not update the status.') }; // atomic guard (C-10)
    orders.update({ ...o, status: next });
    auditLog.append(o.id, { status: next, at: new Date().toISOString(), source: `Admin · ${adminName}` });
    return { ok: true, message: t('Status updated: {status}', { status: t(STATUS_LABEL[next]) }) };
  });
}

/** FR-72: cancel a Confirmed order, return its stock and request a refund. */
export function cancelOrder(orderId: string, adminName: string): { ok: boolean; message: string } {
  return transaction(() => {
    const o = orders.find(orderId);
    if (!o || o.status !== 'Confirmed') return { ok: false, message: t('Only orders in Confirmed status can be cancelled.') };
    const refund = paymentService.requestRefund(o.id, o.total, 'Order cancelled by admin');
    orders.update({ ...o, status: 'Cancelled', paymentStatus: 'Refund requested', refundRequests: [...o.refundRequests, refund] });
    auditLog.append(o.id, { status: 'Cancelled', at: refund.at, source: `Admin · ${adminName}`, note: 'Stock returned and refund request sent to the payment gateway' });
    inventorySystem.release(stockLines(o.items));
    return { ok: true, message: t('Order {id} cancelled. Stock returned and refund requested.', { id: o.id }) };
  });
}
