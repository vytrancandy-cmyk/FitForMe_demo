import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Garment } from '../../../../shared/types';
import { ProductImage } from './ProductImage';
import { SwatchDot } from '../common/Swatch';
import { formatVND } from '../../../utils/format';
import { totalStock } from '../../../../shared/rules/stock';
import { CATEGORY_LABEL } from '../../../../shared/reference/silhouettes';
import { t } from '../../../../shared/i18n';

export function stockLabel(g: Garment): { text: string; tone: 'in' | 'low' | 'out' } {
  const n = totalStock(g);
  if (n === 0) return { text: t('Out of stock'), tone: 'out' };
  if (n <= 10) return { text: t('Low stock'), tone: 'low' };
  return { text: t('In stock'), tone: 'in' };
}

export function ProductCard({ garment }: { garment: Garment }) {
  const s = stockLabel(garment);
  return (
    <article className="group flex flex-col border border-outline-variant bg-surface-container-lowest transition-colors hover:border-primary">
      <Link to={`/garments/${garment.id}`} className="relative block aspect-[4/5] overflow-hidden bg-surface-container-low" tabIndex={-1} aria-hidden>
        <ProductImage garment={garment} imageIndex={garment.images.length ? 0 : undefined} className={`transition-transform duration-300 group-hover:scale-[1.03] ${s.tone === 'out' ? 'opacity-50 grayscale' : ''}`} />
        {s.tone === 'out' && <span className="label-micro absolute left-3 top-3 bg-primary px-2 py-1 text-on-primary">{t('Out of stock')}</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-3 border-t border-outline-variant p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="label-micro text-secondary">{t(CATEGORY_LABEL[garment.category])}</p>
            <h3 className="mt-1 text-body-lg font-medium leading-snug">
              <Link to={`/garments/${garment.id}`} className="hover:opacity-70">
                {t(garment.name)}
              </Link>
            </h3>
          </div>
          <p className="shrink-0 text-body-sm font-medium">{formatVND(garment.price)}</p>
        </div>
        <div className="flex items-center gap-1.5" aria-label={t('Available colours: {list}', { list: garment.colours.map((c) => t(c.name)).join(', ') })}>
          {garment.colours.map((c) => (
            <SwatchDot key={c.id} colour={c} />
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-outline-variant pt-3">
          <span className={`label-micro flex items-center gap-1.5 ${s.tone === 'out' ? 'text-error' : s.tone === 'low' ? 'text-on-surface' : 'text-secondary'}`}>
            <span className={`inline-block h-1.5 w-1.5 ${s.tone === 'out' ? 'bg-error' : s.tone === 'low' ? 'bg-on-surface' : 'bg-secondary'}`} aria-hidden />
            {s.text}
          </span>
          <Link to={`/garments/${garment.id}`} className="label-caps flex items-center gap-1 text-on-surface hover:opacity-70">
            {t('View details')} <ArrowRight size={14} aria-hidden />
            <span className="sr-only">: {t(garment.name)}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
