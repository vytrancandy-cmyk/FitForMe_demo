import type { CartItem, Design, Garment } from '../models/types';
import { getState, setState } from '../models/db';
import { comboStock } from './catalogController';
import { uid } from '../utils/hash';
import { t } from '../i18n';

export const MAX_QTY = 10;

export function designPrice(g: Garment, design: Pick<Design, 'elements'>): number {
  return g.price + design.elements.reduce((sum, e) => sum + (e.type === 'patch' ? e.patchPrice ?? 0 : 0), 0);
}

export function getCart(userId: string): CartItem[] {
  return getState().carts[userId] ?? [];
}

function writeCart(userId: string, items: CartItem[]) {
  setState((s) => ({ ...s, carts: { ...s.carts, [userId]: items } }));
}

/** Adds exactly one copy of the displayed configuration (FR-34, FR-46). */
export function addDesignToCart(userId: string, g: Garment, design: Design): CartItem {
  const colour = g.colours.find((c) => c.id === design.colourId) ?? g.colours[0];
  const item: CartItem = {
    id: 'ci_' + uid(),
    garmentId: g.id,
    garmentName: g.name,
    category: g.category,
    colourId: colour.id,
    colourName: colour.name,
    colourHex: colour.hex,
    size: design.size,
    quantity: 1,
    unitPrice: designPrice(g, design),
    elements: structuredClone(design.elements),
    addedAt: new Date().toISOString(),
  };
  writeCart(userId, [...getCart(userId), item]);
  return item;
}

export function availableFor(item: CartItem): { stock: number; active: boolean } {
  const g = getState().garments.find((x) => x.id === item.garmentId);
  if (!g) return { stock: 0, active: false };
  return { stock: comboStock(g, item.colourId, item.size), active: g.active };
}

/** FR-49 — whole number from 1 to min(10, stock). Returns an error message or null. */
export function validateQuantity(item: CartItem, raw: number): string | null {
  const { stock } = availableFor(item);
  if (!Number.isInteger(raw) || raw < 1 || raw > MAX_QTY) return t('Enter a quantity from 1 to {max}', { max: MAX_QTY });
  if (raw > stock) return t('Only {n} left in stock', { n: stock });
  return null;
}

export function setQuantity(userId: string, itemId: string, qty: number) {
  writeCart(userId, getCart(userId).map((i) => (i.id === itemId ? { ...i, quantity: qty } : i)));
}

export function removeItem(userId: string, itemId: string) {
  writeCart(userId, getCart(userId).filter((i) => i.id !== itemId));
}

export function clearCart(userId: string) {
  writeCart(userId, []);
}
