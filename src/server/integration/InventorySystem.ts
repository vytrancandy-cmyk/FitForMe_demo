/**
 * INTEGRATION — Inventory System (C-06). The external system holds the official stock;
 * FitForMe talks to it only through this interface.
 */
import type { CartItem, Size } from '../../shared/types';
import { read, write } from '../data/store';

export interface StockLine {
  garmentId: string;
  colourId: string;
  size: Size;
  quantity: number;
}

export interface InventorySystem {
  /** Ids of the cart items that cannot be supplied (garment inactive or not enough stock). */
  findUnavailable(items: CartItem[]): string[];
  /** Take stock out for a new order (C-09). */
  reserve(lines: StockLine[]): void;
  /** Put stock back for a cancelled or expired order. */
  release(lines: StockLine[]): void;
}

type ComboKey = string;
const keyOf = (gid: string, cid: string, size: Size): ComboKey => `${gid}|${cid}|${size}`;

function applyStock(lines: StockLine[], sign: 1 | -1): void {
  write((s) => ({
    ...s,
    garments: s.garments.map((g) => {
      const mine = lines.filter((l) => l.garmentId === g.id);
      if (!mine.length) return g;
      const stock = structuredClone(g.stock);
      for (const l of mine) {
        stock[l.colourId] = stock[l.colourId] ?? {};
        stock[l.colourId][l.size] = Math.max(0, (stock[l.colourId][l.size] ?? 0) + sign * l.quantity);
      }
      return { ...g, stock };
    }),
  }));
}

/**
 * Demo adapter: the "Inventory System" is the stock copy kept on each garment in the demo store.
 * A real adapter would call the provider's API here, and nothing outside this file would change.
 */
export const inventorySystem: InventorySystem = {
  findUnavailable(items) {
    const garments = read().garments;
    const need = new Map<ComboKey, number>();
    for (const it of items) need.set(keyOf(it.garmentId, it.colourId, it.size), (need.get(keyOf(it.garmentId, it.colourId, it.size)) ?? 0) + it.quantity);
    return items
      .filter((it) => {
        const g = garments.find((x) => x.id === it.garmentId);
        if (!g || !g.active) return true;
        const have = g.stock[it.colourId]?.[it.size] ?? 0;
        return (need.get(keyOf(it.garmentId, it.colourId, it.size)) ?? 0) > have;
      })
      .map((it) => it.id);
  },
  reserve: (lines) => applyStock(lines, -1),
  release: (lines) => applyStock(lines, 1),
};
