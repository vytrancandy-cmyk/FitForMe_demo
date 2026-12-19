/** DATA ACCESS — garments and the patch library (UC-02, UC-08). */
import type { Garment, Patch } from '../../../shared/types';
import { read, write } from '../store';

export function listGarments(): Garment[] {
  return read().garments;
}

export function findGarment(id: string): Garment | undefined {
  return read().garments.find((g) => g.id === id);
}

/** Insert a new garment (first in the list) or replace an existing one. */
export function saveGarment(garment: Garment): void {
  write((s) => {
    const exists = s.garments.some((g) => g.id === garment.id);
    return { ...s, garments: exists ? s.garments.map((g) => (g.id === garment.id ? garment : g)) : [garment, ...s.garments] };
  });
}

export function setActive(id: string, active: boolean): void {
  write((s) => ({ ...s, garments: s.garments.map((g) => (g.id === id ? { ...g, active } : g)) }));
}

export function listPatches(): Patch[] {
  return read().patches;
}

/** Insert a new patch (last in the library) or replace an existing one. */
export function savePatch(patch: Patch): void {
  write((s) => {
    const exists = s.patches.some((p) => p.id === patch.id);
    return { ...s, patches: exists ? s.patches.map((p) => (p.id === patch.id ? patch : p)) : [...s.patches, patch] };
  });
}

export function removePatch(id: string): void {
  write((s) => ({ ...s, patches: s.patches.filter((p) => p.id !== id) }));
}
