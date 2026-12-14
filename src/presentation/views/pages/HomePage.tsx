import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CustomerLayout } from '../components/common/PageLayout';
import { GarmentView } from '../components/products/GarmentView';
import { ProductCard } from '../components/products/ProductCard';
import { useGarments } from '../../model/serverData';
import { isInStock } from '../../../shared/rules/stock';
import { useDesign } from '../../model/DesignContext';
import { CATEGORY_LABEL, DEFAULT_PRINT_AREAS } from '../../../shared/reference/silhouettes';
import type { Category, DesignElement } from '../../../shared/types';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { measureText } from '../../utils/design';
import { buildSeedPatches } from '../../../shared/reference/defaultPatches';
import { t } from '../../../shared/i18n';

const heroText = (id: string, text: string, font: string, sizePt: number, x: number, y: number, color: string, rotation = 0): DesignElement => ({
  id, type: 'text', side: 'front', x, y, rotation, text, font, color, sizePt, ...measureText(text, font, sizePt),
});
const heroTee = () => [heroText('h1', 'WEAR', 'Inter', 150, 14, 9, '#000000'), heroText('h2', 'CREATIVE', 'Impact', 130, 14, 17, '#000000')];
const heroHoodie = () => [heroText('h3', 'SAIGON', 'Georgia', 120, 15, 10, '#F2F0EB', -6), { id: 'h4', type: 'patch' as const, side: 'front' as const, x: 15, y: 24, w: 9, h: 9, rotation: 8, src: buildSeedPatches()[2].image, name: 'Star' }];

const CATS: { cat: Category; hex: string }[] = [
  { cat: 'tshirt', hex: '#F2F0EB' },
  { cat: 'hoodie', hex: '#1B1B1B' },
  { cat: 'trousers', hex: '#6B7075' },
  { cat: 'jumpsuit', hex: '#5B5E3C' },
];

const STEPS = [
  { title: 'Pick a garment', text: 'Choose a style, colour and in-stock size from the studio catalogue.' },
  { title: 'Design the print area', text: 'Add text, upload a PNG/JPG or place patches inside the calibrated print area.' },
  { title: 'Preview in 3D & try on', text: 'Spin 360°, change the lighting, or see the design on yourself through your camera, right on your device.' },
  { title: 'Made to order', text: 'Check print sizes in cm, pay securely and wait while your piece is made just for you.' },
];

export default function HomePage() {
  useDocumentTitle(t('Wear your creativity'));
  const garments = useGarments();
  const { design } = useDesign();
  const navigate = useNavigate();
  const available = garments.filter((g) => g.active && isInStock(g));
  // one featured garment per category, newest first
  const featuredList = (['tshirt', 'hoodie', 'trousers', 'jumpsuit'] as Category[])
    .map((c) => available.find((g) => g.category === c))
    .filter((g): g is NonNullable<typeof g> => !!g);
  const start = () => navigate(design ? '/customise' : '/catalogue');

  return (
    <CustomerLayout>
      {/* Hero */}
      <section className="container-page pb-20 pt-8 md:pb-24">
        <div className="grid grid-cols-1 border border-outline-variant bg-surface-container-lowest lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-10 p-6 sm:p-10 lg:col-span-5 lg:p-12">
            <div className="flex flex-col gap-5">
              <span className="label-caps text-on-surface-variant">{t('Personalised clothing studio')}</span>
              <h1 className="text-display-m text-balance md:text-display-xl">{t('Wear your creativity')}</h1>
              <p className="max-w-prose text-body-lg text-on-surface-variant">
                {t('T-shirts, hoodies, trousers and jumpsuits designed by you — add text, images and patches, and preview in 3D before you order.')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className="btn-primary" onClick={start}>
                {design ? t('Continue designing') : t('Start designing')}
              </button>
              <Link to="/catalogue" className="btn-text">
                {t('Browse catalogue')} <ArrowRight size={14} aria-hidden />
              </Link>
            </div>
          </div>
          <div className="relative grid min-h-[320px] grid-cols-2 items-end gap-2 overflow-hidden border-t border-outline-variant bg-surface-container px-4 pt-10 sm:min-h-[420px] lg:col-span-7 lg:border-l lg:border-t-0">
            <GarmentView category="tshirt" colourHex="#F2F0EB" elements={heroTee()} printArea={DEFAULT_PRINT_AREAS.tshirt.front} title={t('Chalk white T-shirt printed with WEAR CREATIVE')} className="w-full translate-y-6" />
            <GarmentView category="hoodie" colourHex="#1B1B1B" elements={heroHoodie()} printArea={DEFAULT_PRINT_AREAS.hoodie.front} title={t('Black hoodie printed with SAIGON')} className="w-full -translate-y-2" />
            <span className="label-micro absolute bottom-4 right-4 bg-surface-container-lowest px-2 py-1 text-secondary">{t('Design preview')}</span>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container-page pb-20 md:pb-24" aria-labelledby="cat-heading">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-outline-variant pb-6 md:flex-row md:items-end">
          <div className="flex flex-col gap-1">
            <span className="label-caps text-on-surface-variant">{t('Styles')}</span>
            <h2 id="cat-heading" className="text-headline-m md:text-headline-lg">{t('Shop by category')}</h2>
          </div>
          <Link to="/catalogue" className="btn-text">
            {t('View all')} <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {CATS.map(({ cat, hex }) => (
            <Link key={cat} to={`/catalogue?type=${cat}`} className="group flex flex-col border border-outline-variant bg-surface-container-lowest transition-colors hover:border-primary">
              <div className="aspect-[4/5] bg-surface-container-low">
                <GarmentView category={cat} colourHex={hex} title={t('Customisable {type}', { type: t(CATEGORY_LABEL[cat]).toLowerCase() })} className="h-full w-full p-[12%] transition-transform duration-300 group-hover:scale-[1.03]" />
              </div>
              <div className="flex items-center justify-between border-t border-outline-variant px-4 py-4">
                <h3 className="text-body-lg font-medium">{t(CATEGORY_LABEL[cat])}</h3>
                <ArrowRight size={16} className="text-secondary transition-transform group-hover:translate-x-1 group-hover:text-on-surface" aria-hidden />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="container-page pb-20 md:pb-24" aria-labelledby="featured-heading">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-outline-variant pb-6 md:flex-row md:items-end">
          <div className="flex flex-col gap-1">
            <span className="label-caps text-on-surface-variant">{t('Ready to customise')}</span>
            <h2 id="featured-heading" className="text-headline-m md:text-headline-lg">{t('Featured garments')}</h2>
          </div>
          <p className="label-caps text-secondary">{t('Calibrated front & back print areas')}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredList.map((g) => (
            <ProductCard key={g.id} garment={g} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="about" className="scroll-mt-20 border-y border-outline-variant bg-surface-container-lowest" aria-labelledby="how-heading">
        <div className="container-page py-20 md:py-24">
          <div className="mb-12 grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-1 lg:col-span-5">
              <span className="label-caps text-on-surface-variant">{t('Process · About us')}</span>
              <h2 id="how-heading" className="text-headline-m md:text-headline-lg">{t('How it works')}</h2>
            </div>
            <p className="text-body-lg text-on-surface-variant lg:col-span-7">
              {t('FitForMe helps shoppers in Vietnam see exactly what a piece will look like before they buy — closing the gap between expectation and what arrives.')}
            </p>
          </div>
          <ol className="grid grid-cols-1 gap-px border border-outline-variant bg-outline-variant sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-4 bg-surface-container-lowest p-6 lg:p-8">
                <span className="label-caps text-secondary">{t('Step {n}', { n: String(i + 1).padStart(2, '0') })}</span>
                <h3 className="text-headline-md">{t(s.title)}</h3>
                <p className="text-body-sm text-on-surface-variant">{t(s.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page py-20 md:py-24">
        <div className="flex flex-col items-start justify-between gap-8 bg-primary p-8 text-on-primary sm:p-12 lg:flex-row lg:items-end">
          <div className="flex max-w-2xl flex-col gap-4">
            <span className="label-caps opacity-70">FitForMe Studio</span>
            <h2 className="text-headline-m md:text-headline-lg">{t('Ready to create your first design?')}</h2>
            <p className="text-body-lg opacity-80">{t('Open the design studio to try out text and patches and see your piece from every angle in real time.')}</p>
          </div>
          <button type="button" onClick={start} className="btn border border-on-primary bg-on-primary text-primary hover:opacity-80">
            {t('Start designing')}
          </button>
        </div>
      </section>
    </CustomerLayout>
  );
}
