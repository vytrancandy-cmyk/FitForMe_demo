/**
 * DATA ACCESS — order status history (FR-73, NFR-18).
 * Append-only: entries can be added but never changed or deleted.
 */
import type { TimelineEntry } from '../../../shared/types';
import { write } from '../store';

export function append(orderId: string, entry: TimelineEntry): void {
  write((s) => ({ ...s, orders: s.orders.map((o) => (o.id === orderId ? { ...o, timeline: [...o.timeline, entry] } : o)) }));
}
