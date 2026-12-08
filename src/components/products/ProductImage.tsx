import type { Garment, Side } from '../../types';
import { GarmentView } from './GarmentView';

/** Shows the first uploaded product image, or the vector render in the chosen colour. */
export function ProductImage({ garment, colourId, side = 'front', imageIndex, className = '' }: { garment: Garment; colourId?: string; side?: Side; imageIndex?: number; className?: string }) {
  const colour = garment.colours.find((c) => c.id === colourId) ?? garment.colours[0];
  const img = imageIndex !== undefined ? garment.images[imageIndex] : undefined;
  if (img) return <img src={img} alt={`${garment.name} — product image`} className={`h-full w-full object-cover ${className}`} />;
  return (
    <GarmentView
      category={garment.category}
      colourHex={colour?.hex ?? '#ddd'}
      side={side}
      title={`${garment.name} in ${colour?.name ?? ''}, ${side === 'front' ? 'front' : 'back'}`}
      className={`h-full w-full p-[8%] ${className}`}
    />
  );
}
