/** BUSINESS — Catalogue Service: garments, variants and the patch library (UC-02, UC-08). */
import type { Garment, Patch } from '../../../shared/types';
import { uid } from '../../../shared/hash';
import * as catalogue from '../../data/repositories/CatalogueRepository';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function listGarments(): Garment[] {
  return catalogue.listGarments();
}

export function getGarment(id: string): Garment | undefined {
  return catalogue.findGarment(id);
}

export function listPatches(): Patch[] {
  return catalogue.listPatches();
}

let failNextLoad = new URLSearchParams(location.search).get('demo') === 'catalogue-error';

/** UC-02. Append ?demo=catalogue-error to the URL to see the failure + Retry state (FR-18). */
export async function fetchActiveGarments(): Promise<Garment[]> {
  await wait(350);
  if (failNextLoad) {
    failNextLoad = false;
    throw new Error('Network error');
  }
  return catalogue.listGarments().filter((g) => g.active);
}

// ---------------- Admin (UC-08) ----------------

/** FR-63, FR-65: save a new or edited garment and publish it within 5 seconds. */
export async function saveGarment(input: Garment): Promise<Garment> {
  await wait(400); // simulated save + Inventory System sync
  const exists = !!catalogue.findGarment(input.id);
  const saved = exists ? input : { ...input, id: 'g' + uid(), createdAt: new Date().toISOString() };
  catalogue.saveGarment(saved);
  return saved;
}

/** FR-66: a deactivated garment is hidden from the catalogue; carts and orders keep it. */
export function setGarmentActive(id: string, active: boolean) {
  catalogue.setActive(id, active);
}

/** FR-67 */
export function savePatch(p: Patch) {
  const exists = catalogue.listPatches().some((x) => x.id === p.id);
  catalogue.savePatch(exists ? p : { ...p, id: 'p' + uid() });
}

export function removePatch(id: string) {
  catalogue.removePatch(id);
}
