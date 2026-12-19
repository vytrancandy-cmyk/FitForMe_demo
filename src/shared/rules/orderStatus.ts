/** Order lifecycle (Appendix A §3.7, FR-71): Pending payment → Confirmed → In production → Shipped → Delivered, or Cancelled. */
import type { OrderStatus } from '../types';

export const PAYMENT_TIMEOUT_MS = 30 * 60 * 1000; // FR-60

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
