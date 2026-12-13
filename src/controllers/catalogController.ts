import type { Garment, Patch, Size } from '../models/types';
import { getState, setState } from '../models/db';
import { uid } from '../utils/hash';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function comboStock(g: Garment, colourId: string, size: Size): number {
  return g.stock[colourId]?.[size] ?? 0;
}

export function totalStock(g: Garment): number {
  return Object.values(g.stock).reduce((sum, bySize) => sum + Object.values(bySize).reduce((a, b) => a + (b ?? 0), 0), 0);
}

export function isInStock(g: Garment): boolean {
  return totalStock(g) > 0;
}

export function getGarment(id: string): Garment | undefined {
  return getState().garments.find((g) => g.id === id);
}

let failNextLoad = new URLSearchParams(location.search).get('demo') === 'catalogue-error';

/** Simulated catalogue API (UC-02). Append ?demo=catalogue-error to the URL to see the failure + Retry state (FR-18). */
export async function fetchActiveGarments(): Promise<Garment[]> {
  await wait(350);
  if (failNextLoad) {
    failNextLoad = false;
    throw new Error('Network error');
  }
  return getState().garments.filter((g) => g.active);
}

// ---------------- Admin (UC-08) ----------------

export async function saveGarment(input: Garment): Promise<Garment> {
  await wait(400); // simulated save + Inventory System sync (FR-63, < 5 s)
  const exists = getState().garments.some((g) => g.id === input.id);
  const saved = exists ? input : { ...input, id: 'g' + uid(), createdAt: new Date().toISOString() };
  setState((s) => ({
    ...s,
    garments: exists ? s.garments.map((g) => (g.id === input.id ? saved : g)) : [saved, ...s.garments],
  }));
  return saved;
}

export function setGarmentActive(id: string, active: boolean) {
  setState((s) => ({ ...s, garments: s.garments.map((g) => (g.id === id ? { ...g, active } : g)) }));
}

export function savePatch(p: Patch) {
  setState((s) => {
    const exists = s.patches.some((x) => x.id === p.id);
    return {
      ...s,
      patches: exists ? s.patches.map((x) => (x.id === p.id ? p : x)) : [...s.patches, { ...p, id: 'p' + uid() }],
    };
  });
}

export function removePatch(id: string) {
  setState((s) => ({ ...s, patches: s.patches.filter((p) => p.id !== id) }));
}

/** Inventory System adjustments (reserve: negative delta, return: positive). */
export function adjustStock(changes: { garmentId: string; colourId: string; size: Size; delta: number }[]) {
  setState((s) => ({
    ...s,
    garments: s.garments.map((g) => {
      const mine = changes.filter((c) => c.garmentId === g.id);
      if (!mine.length) return g;
      const stock = structuredClone(g.stock);
      for (const c of mine) {
        stock[c.colourId] = stock[c.colourId] ?? {};
        stock[c.colourId][c.size] = Math.max(0, (stock[c.colourId][c.size] ?? 0) + c.delta);
      }
      return { ...g, stock };
    }),
  }));
}
