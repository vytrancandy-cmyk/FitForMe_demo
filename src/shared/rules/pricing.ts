/** Price of a garment with its design: base price plus every patch (FR-32). */
import type { Design, Garment } from '../types';

export function designPrice(g: Garment, design: Pick<Design, 'elements'>): number {
  return g.price + design.elements.reduce((sum, e) => sum + (e.type === 'patch' ? e.patchPrice ?? 0 : 0), 0);
}
