import type { Garment, Side } from '../../../../shared/types';
import { GarmentView } from './GarmentView';
import { t } from '../../../../shared/i18n';

/** Shows the first uploaded product image, or the vector render in the chosen colour. */
export function ProductImage({ garment, colourId, side = 'front', imageIndex, className = '' }: { garment: Garment; colourId?: string; side?: Side; imageIndex?: number; className?: string }) {
  const colour = garment.colours.find((c) => c.id === colourId) ?? garment.colours[0];
  const img = imageIndex !== undefined ? garment.images[imageIndex] : undefined;
  if (img) return <img src={img} alt={t('{name} — garment photo', { name: t(garment.name) })} className={`h-full w-full object-cover ${className}`} />;
  return (
    <GarmentView
      category={garment.category}
      colourHex={colour?.hex ?? '#ddd'}
      side={side}
      title={t('{name} in {colour}, {side}', { name: t(garment.name), colour: t(colour?.name ?? ''), side: t(side === 'front' ? 'Front' : 'Back').toLowerCase() })}
      className={`h-full w-full p-[8%] ${className}`}
    />
  );
}
