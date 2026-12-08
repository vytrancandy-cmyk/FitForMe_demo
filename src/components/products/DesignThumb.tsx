import type { CartItem, Side } from '../../types';
import { GarmentView } from './GarmentView';
import { useDb } from '../../services/db';
import { DEFAULT_PRINT_AREAS, SIDE_LABEL } from '../../data/silhouettes';
import { cm } from '../../utils/format';

/** Thumbnail of a customised cart/order item — the exact design snapshot from the editor. */
export function DesignThumb({ item, className = '' }: { item: CartItem; className?: string }) {
  const g = useDb((s) => s.garments.find((x) => x.id === item.garmentId));
  const side: Side = item.elements.some((e) => e.side === 'front') || !item.elements.length ? 'front' : 'back';
  const areas = g?.printAreas ?? DEFAULT_PRINT_AREAS[item.category];
  return (
    <GarmentView
      category={item.category}
      colourHex={item.colourHex}
      side={side}
      elements={item.elements}
      printArea={areas[side]}
      title={`${item.garmentName} in ${item.colourName}, ${SIDE_LABEL[side].toLowerCase()} design`}
      className={`h-full w-full p-[8%] ${className}`}
    />
  );
}

export function designSummary(item: CartItem): string {
  if (!item.elements.length) return 'No customisation (plain garment)';
  return item.elements
    .map((e) => `${e.type === 'text' ? `Text “${(e.text ?? '').slice(0, 18)}${(e.text ?? '').length > 18 ? '…' : ''}”` : e.type === 'patch' ? `Patch ${e.name}` : 'Uploaded image'} (${cm(e.w)} × ${cm(e.h)} cm, ${SIDE_LABEL[e.side].toLowerCase()})`)
    .join(' · ');
}
