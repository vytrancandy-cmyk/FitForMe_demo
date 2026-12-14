/** DATA ACCESS — carts, saved per account so they survive sign-out (FR-52). */
import type { CartItem } from '../../../shared/types';
import { read, write } from '../store';

/** The saved cart, or undefined when the customer has never had one. */
export function find(userId: string): CartItem[] | undefined {
  return read().carts[userId];
}

export function save(userId: string, items: CartItem[]): void {
  write((s) => ({ ...s, carts: { ...s.carts, [userId]: items } }));
}
