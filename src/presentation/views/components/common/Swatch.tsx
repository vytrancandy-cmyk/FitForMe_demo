import { Check } from 'lucide-react';
import type { GarmentColour } from '../../../../shared/types';
import { luminance } from '../../../utils/design';
import { t } from '../../../../shared/i18n';

export function SwatchDot({ colour, size = 14 }: { colour: GarmentColour; size?: number }) {
  return <span title={t(colour.name)} className="inline-block border border-outline-variant" style={{ width: size, height: size, background: colour.hex }} />;
}

export function SwatchButton({ colour, selected, onClick, disabled, label }: { colour: { hex: string; name: string }; selected: boolean; onClick: () => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label ?? colour.name}
      title={colour.name}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex h-9 w-9 items-center justify-center border transition-all disabled:opacity-40 ${selected ? 'border-primary ring-1 ring-primary ring-offset-2' : 'border-outline-variant hover:border-outline'}`}
      style={{ background: colour.hex }}
    >
      {selected && <Check size={16} aria-hidden color={luminance(colour.hex) < 0.5 ? '#fff' : '#000'} />}
    </button>
  );
}
