/**
 * DATA ACCESS — orders (UC-07, UC-09).
 * The status timeline is not written here: only AuditLogRepository may add to it (NFR-18).
 */
import type { Order } from '../../../shared/types';
import { read, write } from '../store';

export function list(): Order[] {
  return read().orders;
}

export function find(id: string): Order | undefined {
  return read().orders.find((o) => o.id === id);
}

/** Next order number, e.g. FFM-2026-4815. */
export function nextId(): string {
  const max = read().orders.reduce((m, o) => Math.max(m, Number(o.id.split('-').pop()) || 0), 4800);
  return `FFM-2026-${max + 1}`;
}

/** Save a new order (newest first) with an empty timeline. */
export function insert(order: Omit<Order, 'timeline'>): void {
  write((s) => ({ ...s, orders: [{ ...order, timeline: [] }, ...s.orders] }));
}

/** Save changes to an existing order. Any timeline in `order` is ignored. */
export function update(order: Order): void {
  write((s) => ({ ...s, orders: s.orders.map((o) => (o.id === order.id ? { ...order, timeline: o.timeline } : o)) }));
}
