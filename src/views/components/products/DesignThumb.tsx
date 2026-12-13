import type { CartItem, Side } from '../../../models/types';
import { GarmentView } from './GarmentView';
import { useDb } from '../../../models/db';
import { DEFAULT_PRINT_AREAS, SIDE_LABEL } from '../../../models/data/silhouettes';
import { cm } from '../../../utils/format';
import { t } from '../../../i18n';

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
      title={t('{name} in {colour}, {side} design', { name: t(item.garmentName), colour: t(item.colourName), side: t(SIDE_LABEL[side]).toLowerCase() })}
      className={`h-full w-full p-[8%] ${className}`}
    />
  );
}

export function designSummary(item: CartItem): string {
  if (!item.elements.length) return t('No customisation (plain garment)');
  return item.elements
    .map((e) => {
      const what =
        e.type === 'text'
          ? t('Text “{text}”', { text: `${(e.text ?? '').slice(0, 18)}${(e.text ?? '').length > 18 ? '…' : ''}` })
          : e.type === 'patch'
            ? t('Patch {name}', { name: t(e.name ?? '') })
            : t('Uploaded image');
      return `${what} (${cm(e.w)} × ${cm(e.h)} cm, ${t(SIDE_LABEL[e.side]).toLowerCase()})`;
    })
    .join(' · ');
}
