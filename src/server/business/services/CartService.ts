/** BUSINESS — Cart Service: cart contents and quantity limits (UC-06). */
import type { CartItem, Design, Garment } from '../../../shared/types';
import { MAX_QTY } from '../../../shared/rules/cart';
import { comboStock } from '../../../shared/rules/stock';
import { designPrice } from '../../../shared/rules/pricing';
import { uid } from '../../../shared/hash';
import { t } from '../../../shared/i18n';
import * as carts from '../../data/repositories/CartRepository';
import * as catalogue from '../../data/repositories/CatalogueRepository';

/** The saved cart, or undefined when the customer has never had one. */
export function findCart(userId: string): CartItem[] | undefined {
  return carts.find(userId);
}

export function getCart(userId: string): CartItem[] {
  return carts.find(userId) ?? [];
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
  carts.save(userId, [...getCart(userId), item]);
  return item;
}

/** FR-53: current stock and status of the garment behind a cart item. */
export function availableFor(item: CartItem): { stock: number; active: boolean } {
  const g = catalogue.findGarment(item.garmentId);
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
  carts.save(userId, getCart(userId).map((i) => (i.id === itemId ? { ...i, quantity: qty } : i)));
}

export function removeItem(userId: string, itemId: string) {
  carts.save(userId, getCart(userId).filter((i) => i.id !== itemId));
}

/** FR-57: called by Order Service after a confirmed payment. */
export function clearCart(userId: string) {
  carts.save(userId, []);
}
