/** Stock rules on the synchronised copy of the Inventory System (FR-12, FR-17). */
import type { Garment, Size } from '../types';

export function comboStock(g: Garment, colourId: string, size: Size): number {
  return g.stock[colourId]?.[size] ?? 0;
}

export function totalStock(g: Garment): number {
  return Object.values(g.stock).reduce((sum, bySize) => sum + Object.values(bySize).reduce((a, b) => a + (b ?? 0), 0), 0);
}

export function isInStock(g: Garment): boolean {
  return totalStock(g) > 0;
}
