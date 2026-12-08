import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ruler, SlidersHorizontal } from 'lucide-react';
import { CustomerLayout } from '../components/common/PageLayout';
import { ProductImage } from '../components/products/ProductImage';
import { SwatchButton } from '../components/common/Swatch';
import { EmptyState, Notice } from '../components/common/States';
import { useDb } from '../services/db';
import { comboStock } from '../services/catalogService';
import { useDesign } from '../context/DesignContext';
import { useUI } from '../context/UIContext';
import { CATEGORY_LABEL } from '../data/silhouettes';
import { formatVND, cm } from '../utils/format';
import type { Side, Size } from '../types';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

type View = { kind: 'render'; side: Side } | { kind: 'image'; index: number };

export default function GarmentDetailsPage() {
  const { id } = useParams();
  const garment = useDb((s) => s.garments.find((g) => g.id === id));
  useDocumentTitle(garment?.name ?? 'Product');
  const navigate = useNavigate();
  const { design, startDesign } = useDesign();
  const { confirm } = useUI();

  const [colourId, setColourId] = useState(garment?.colours[0]?.id ?? '');
  const [size, setSize] = useState<Size | null>(null);
  const [view, setView] = useState<View>({ kind: 'render', side: 'front' });

  useEffect(() => {
    if (!garment) return;
    const firstColour = garment.colours.find((c) => garment.sizes.some((s) => comboStock(garment, c.id, s) > 0)) ?? garment.colours[0];
    setColourId(firstColour.id);
    setSize(garment.sizes.find((s) => comboStock(garment, firstColour.id, s) > 0) ?? null);
    setView({ kind: 'render', side: 'front' });
  }, [garment?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!garment || !garment.active) {
    return (
      <CustomerLayout>
        <div className="container-page py-16">
          <EmptyState title="This product is no longer available" action={<Link to="/catalogue" className="btn-primary">Back to catalogue</Link>}>
            This product doesn’t exist or has been discontinued.
          </EmptyState>
        </div>
      </CustomerLayout>
    );
  }

  const colour = garment.colours.find((c) => c.id === colourId) ?? garment.colours[0];
  const stock = size ? comboStock(garment, colour.id, size) : 0;
  const canCustomise = !!size && stock > 0;

  const onCustomise = async () => {
    if (!canCustomise || !size) return;
    if (design && design.elements.length > 0) {
      const sameGarment = design.garmentId === garment.id && design.colourId === colour.id && design.size === size;
      if (!sameGarment) {
        const ok = await confirm({
          title: 'Start a new design?',
          message: 'You have an unsaved design for a different product. It will be lost if you start a new design.',
          confirmLabel: 'Start new design',
          cancelLabel: 'Keep current design',
          danger: true,
        });
        if (!ok) return;
        startDesign(garment.id, colour.id, size);
      }
    } else {
      startDesign(garment.id, colour.id, size);
    }
    navigate('/customise');
  };

  const thumbs: { view: View; label: string }[] = [
    { view: { kind: 'render', side: 'front' }, label: 'Front' },
    { view: { kind: 'render', side: 'back' }, label: 'Back' },
    ...garment.images.map((_, i) => ({ view: { kind: 'image', index: i } as View, label: `Photo ${i + 1}` })),
  ];
  const same = (a: View, b: View) => a.kind === b.kind && (a.kind === 'render' ? a.side === (b as typeof a).side : a.index === (b as typeof a).index);

  return (
    <CustomerLayout>
      <div className="container-page py-6 lg:py-10">
        <Link to="/catalogue" className="btn-text -ml-1 mb-4">
          <ArrowLeft size={14} aria-hidden /> Back to catalogue
        </Link>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-14">
          {/* Gallery */}
          <section className="lg:col-span-7" aria-label="Product images">
            <div className="aspect-[4/5] border border-outline-variant bg-surface-container-low sm:aspect-square">
              {view.kind === 'render' ? (
                <ProductImage garment={garment} colourId={colour.id} side={view.side} className="p-[10%]" />
              ) : (
                <ProductImage garment={garment} imageIndex={view.index} />
              )}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6">
              {thumbs.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  aria-label={`View ${t.label}`}
                  aria-pressed={same(t.view, view)}
                  onClick={() => setView(t.view)}
                  className={`aspect-square border bg-surface-container-low transition-colors ${same(t.view, view) ? 'border-primary' : 'border-outline-variant hover:border-outline'}`}
                >
                  {t.view.kind === 'render' ? (
                    <ProductImage garment={garment} colourId={colour.id} side={t.view.side} />
                  ) : (
                    <ProductImage garment={garment} imageIndex={t.view.index} />
                  )}
                </button>
              ))}
            </div>
          </section>

          {/* Options */}
          <section className="flex flex-col gap-8 lg:col-span-5" aria-labelledby="garment-title">
            <div className="flex flex-col gap-3 border-b border-outline-variant pb-6">
              <span className="label-caps text-on-surface-variant">{CATEGORY_LABEL[garment.category]}</span>
              <h1 id="garment-title" className="text-headline-m md:text-headline-lg">{garment.name}</h1>
              <p className="text-headline-md">{formatVND(garment.price)}</p>
              <p className="text-body-sm text-on-surface-variant">{garment.description}</p>
              <p className="text-body-sm text-secondary">Material: {garment.material}</p>
            </div>

            <fieldset>
              <legend className="label-caps mb-3 flex w-full justify-between">
                <span>Colour</span>
                <span className="normal-case tracking-normal text-secondary">{colour.name}</span>
              </legend>
              <div className="flex flex-wrap gap-3">
                {garment.colours.map((c) => (
                  <SwatchButton
                    key={c.id}
                    colour={c}
                    selected={c.id === colour.id}
                    onClick={() => {
                      setColourId(c.id);
                      if (size && comboStock(garment, c.id, size) === 0) setSize(garment.sizes.find((s) => comboStock(garment, c.id, s) > 0) ?? size);
                    }}
                    label={`Colour ${c.name}`}
                  />
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="label-caps mb-3 flex w-full justify-between">
                <span>Size</span>
                <span className={`normal-case tracking-normal ${size && stock === 0 ? 'text-error' : 'text-secondary'}`} aria-live="polite">
                  {size ? (stock > 0 ? `In stock — ${stock} left` : 'Out of stock') : 'Select a size'}
                </span>
              </legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {garment.sizes.map((s) => {
                  const st = comboStock(garment, colour.id, s);
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={size === s}
                      aria-label={`Size ${s}, ${st > 0 ? `${st} in stock` : 'out of stock'}`}
                      onClick={() => setSize(s)}
                      className={`relative min-h-11 border text-body-sm transition-colors ${
                        size === s ? 'border-primary bg-primary text-on-primary' : st === 0 ? 'border-outline-variant text-outline line-through' : 'border-outline-variant hover:border-primary'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {size && stock === 0 && (
              <Notice kind="error">
                {colour.name} / {size} is out of stock. Please choose another size or colour to continue.
              </Notice>
            )}

            <div className="flex flex-col gap-3">
              <button type="button" className="btn-primary w-full" disabled={!canCustomise} onClick={onCustomise}>
                <SlidersHorizontal size={16} aria-hidden />
                {size && stock === 0 ? 'Out of stock' : 'Customise this product'}
              </button>
              <p className="text-body-sm text-secondary">Choose an in-stock size and colour to open the design studio.</p>
            </div>

            <details className="group border border-outline-variant bg-surface-container-lowest">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-label-caps uppercase">
                Stock by size–colour
                <span className="text-secondary group-open:rotate-45 transition-transform" aria-hidden>+</span>
              </summary>
              <div className="overflow-x-auto border-t border-outline-variant">
                <table className="w-full text-body-sm">
                  <caption className="sr-only">Stock quantity for each size and colour combination</caption>
                  <thead>
                    <tr className="text-left">
                      <th scope="col" className="label-micro px-4 py-2 text-secondary">Colour</th>
                      {garment.sizes.map((s) => (
                        <th key={s} scope="col" className="label-micro px-2 py-2 text-right text-secondary">{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {garment.colours.map((c) => (
                      <tr key={c.id} className="border-t border-outline-variant">
                        <th scope="row" className="px-4 py-2 text-left font-normal">{c.name}</th>
                        {garment.sizes.map((s) => {
                          const st = comboStock(garment, c.id, s);
                          return (
                            <td key={s} className={`px-2 py-2 text-right ${st === 0 ? 'text-error' : ''}`}>
                              {st === 0 ? 'Out' : st}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <div className="flex items-start gap-3 border-t border-outline-variant pt-6 text-body-sm text-secondary">
              <Ruler size={16} className="mt-0.5 shrink-0" aria-hidden />
              <p>
                Front print area {cm(garment.printAreas.front.widthCm)} × {cm(garment.printAreas.front.heightCm)} cm · back {cm(garment.printAreas.back.widthCm)} ×{' '}
                {cm(garment.printAreas.back.heightCm)} cm.
              </p>
            </div>
          </section>
        </div>
      </div>
    </CustomerLayout>
  );
}
