import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { CustomerLayout } from '../components/common/PageLayout';
import { ProductCard } from '../components/products/ProductCard';
import { EmptyState, ErrorState } from '../components/common/States';
import { SwatchButton } from '../components/common/Swatch';
import { fetchActiveGarments } from '../../controllers/catalogueController';
import { isInStock } from '../../../shared/rules/stock';
import { useGarments } from '../../model/serverData';
import { CATEGORY_LABEL } from '../../../shared/reference/silhouettes';
import { ALL_SIZES, COLOURS } from '../../../shared/reference/catalogueOptions';
import type { Category, Garment, Size } from '../../../shared/types';
import { formatVND } from '../../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { t, tn } from '../../../shared/i18n';

const PAGE_SIZE = 20; // FR-11
const CATS: Category[] = ['tshirt', 'hoodie', 'trousers', 'jumpsuit'];
type Sort = 'newest' | 'price-asc' | 'price-desc';

const normalise = (s: string) => s.toLocaleLowerCase('vi').normalize('NFC');

export default function CataloguePage() {
  useDocumentTitle(t('Catalogue'));
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [showFilters, setShowFilters] = useState(false);
  const liveGarments = useGarments();
  const [loaded, setLoaded] = useState<Garment[]>([]);

  const load = useCallback(() => {
    setStatus('loading');
    fetchActiveGarments()
      .then((g) => {
        setLoaded(g);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);
  useEffect(load, [load]);

  // keep in sync with admin edits after the first load
  const garments = status === 'ready' ? liveGarments.filter((g) => g.active) : loaded;

  const q = params.get('q') ?? '';
  const types = (params.get('type')?.split(',').filter(Boolean) ?? []) as Category[];
  const sizes = (params.get('size')?.split(',').filter(Boolean) ?? []) as Size[];
  const colours = params.get('colour')?.split(',').filter(Boolean) ?? [];
  const minPrice = params.get('min') ?? '';
  const maxPrice = params.get('max') ?? '';
  const sort = (params.get('sort') as Sort) || 'newest';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [qDraft, setQDraft] = useState(q);
  useEffect(() => setQDraft(q), [q]);

  const update = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete('page');
    setParams(next, { replace: true });
  };
  const toggle = (key: string, list: string[], value: string) =>
    update({ [key]: (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]).join(',') });

  const filtersActive = !!(q || types.length || sizes.length || colours.length || minPrice || maxPrice);
  const priceError = minPrice && maxPrice && Number(minPrice) > Number(maxPrice) ? t('Minimum price must be lower than maximum price.') : '';

  const results = useMemo(() => {
    const nq = normalise(q.trim());
    // FR-13: match the shown (translated) text and the original text
    const matches = (s: string) => normalise(s).includes(nq) || normalise(t(s)).includes(nq);
    const list = garments.filter((g) => {
      if (nq && !matches(g.name) && !matches(g.description)) return false;
      if (types.length && !types.includes(g.category)) return false;
      // size + colour must match the same garment (FR-14) — an available combination of both
      if (sizes.length && !g.sizes.some((s) => sizes.includes(s))) return false;
      if (colours.length && !g.colours.some((c) => colours.includes(c.id))) return false;
      if (sizes.length && colours.length) {
        const ok = g.colours.some((c) => colours.includes(c.id) && g.sizes.some((s) => sizes.includes(s)));
        if (!ok) return false;
      }
      if (minPrice && g.price < Number(minPrice)) return false;
      if (maxPrice && g.price > Number(maxPrice)) return false;
      return true;
    });
    const cmp = (a: Garment, b: Garment) =>
      sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : +new Date(b.createdAt) - +new Date(a.createdAt);
    // FR-12: in-stock garments first in every listing
    return list.sort((a, b) => Number(isInStock(b)) - Number(isInStock(a)) || cmp(a, b));
  }, [garments, q, types, sizes, colours, minPrice, maxPrice, sort]);

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const pageItems = results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const countsByType = (c: Category) => garments.filter((g) => g.category === c).length;
  const usedColours = Object.values(COLOURS).filter((c) => garments.some((g) => g.colours.some((x) => x.id === c.id)));

  const filterPanel = (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h2 className="label-caps">{t('Filters')}</h2>
        <button type="button" className="btn-text min-h-0" disabled={!filtersActive} onClick={() => setParams(sort !== 'newest' ? { sort } : {}, { replace: true })}>
          {t('Clear filters')}
        </button>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="label-caps mb-3 text-on-surface-variant">{t('Garment type')}</legend>
        {CATS.map((c) => (
          <label key={c} className="flex min-h-8 cursor-pointer items-center gap-3 text-body-sm">
            <input type="checkbox" className="h-4 w-4" checked={types.includes(c)} onChange={() => toggle('type', types, c)} />
            {t(CATEGORY_LABEL[c])} <span className="text-secondary">({countsByType(c)})</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="label-caps mb-3 text-on-surface-variant">{t('Size')}</legend>
        <div className="grid grid-cols-3 gap-2">
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sizes.includes(s)}
              onClick={() => toggle('size', sizes, s)}
              className={`min-h-10 border text-body-sm transition-colors ${sizes.includes(s) ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant hover:border-primary'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label-caps mb-3 text-on-surface-variant">{t('Colour')}</legend>
        <div className="flex flex-wrap gap-2">
          {usedColours.map((c) => (
            <SwatchButton key={c.id} colour={{ ...c, name: t(c.name) }} selected={colours.includes(c.id)} onClick={() => toggle('colour', colours, c.id)} label={t('Filter by colour {name}', { name: t(c.name) })} />
          ))}
        </div>
        {colours.length > 0 && <p className="mt-2 text-body-sm text-secondary">{colours.map((c) => t(COLOURS[c]?.name ?? c)).join(', ')}</p>}
      </fieldset>
      <fieldset>
        <legend className="label-caps mb-3 text-on-surface-variant">{t('Price range (₫)')}</legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="min-price" className="label-micro mb-1 block text-secondary">{t('Min')}</label>
            <input id="min-price" type="number" min={0} step={10000} inputMode="numeric" className="field" placeholder="0" value={minPrice} aria-invalid={!!priceError} onChange={(e) => update({ min: e.target.value })} />
          </div>
          <div>
            <label htmlFor="max-price" className="label-micro mb-1 block text-secondary">{t('Max')}</label>
            <input id="max-price" type="number" min={0} step={10000} inputMode="numeric" className="field" placeholder="2.000.000" value={maxPrice} aria-invalid={!!priceError} onChange={(e) => update({ max: e.target.value })} />
          </div>
        </div>
        {priceError && <p className="field-error">{priceError}</p>}
      </fieldset>
    </div>
  );

  return (
    <CustomerLayout>
      <div className="container-page grid grid-cols-1 gap-8 py-8 lg:grid-cols-12 lg:gap-12 lg:py-12">
        <aside className="hidden lg:col-span-3 lg:block xl:col-span-2" aria-label={t('Garment filters')}>
          <div className="sticky top-24">{filterPanel}</div>
        </aside>

        <section className="lg:col-span-9 xl:col-span-10" aria-labelledby="catalogue-title">
          <div className="flex flex-col gap-5 border-b border-outline-variant pb-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 id="catalogue-title" className="text-headline-m md:text-headline-lg">{t('Catalogue')}</h1>
                <p className="mt-1 text-body-sm text-secondary" aria-live="polite">
                  {status === 'ready' ? (results.length ? tn(results.length, 'Showing {n} customisable garment', 'Showing {n} customisable garments') : t('No matching garments')) : t('Loading catalogue…')}
                </p>
              </div>
              <div className="flex items-end gap-2">
                <button type="button" className="btn-secondary lg:hidden" onClick={() => setShowFilters(true)}>
                  <SlidersHorizontal size={16} aria-hidden /> {t('Filters')}
                </button>
                <div>
                  <label htmlFor="sort-select" className="label-micro mb-1 block text-secondary">{t('Sort')}</label>
                  <select id="sort-select" className="field min-w-48" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? null : e.target.value })}>
                    <option value="newest">{t('Newest')}</option>
                    <option value="price-asc">{t('Price: low to high')}</option>
                    <option value="price-desc">{t('Price: high to low')}</option>
                  </select>
                </div>
              </div>
            </div>
            {/* W9 / FR-13: press Enter to search; there is no separate Search button. */}
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                update({ q: qDraft.trim() });
              }}
            >
              <label htmlFor="catalogue-search" className="sr-only">{t('Search by name or description')}</label>
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" aria-hidden />
                <input id="catalogue-search" type="search" enterKeyHint="search" className="field pl-9" placeholder={t('Search by name or description, then press Enter')} value={qDraft} onChange={(e) => setQDraft(e.target.value)} />
              </div>
            </form>
            {filtersActive && (
              <div className="flex flex-wrap items-center gap-2">
                {q && <FilterChip label={`“${q}”`} onRemove={() => update({ q: null })} />}
                {types.map((ty) => <FilterChip key={ty} label={t(CATEGORY_LABEL[ty])} onRemove={() => toggle('type', types, ty)} />)}
                {sizes.map((s) => <FilterChip key={s} label={t('Size {s}', { s })} onRemove={() => toggle('size', sizes, s)} />)}
                {colours.map((c) => <FilterChip key={c} label={t(COLOURS[c]?.name ?? c)} onRemove={() => toggle('colour', colours, c)} />)}
                {minPrice && <FilterChip label={t('From {price}', { price: formatVND(+minPrice) })} onRemove={() => update({ min: null })} />}
                {maxPrice && <FilterChip label={t('Up to {price}', { price: formatVND(+maxPrice) })} onRemove={() => update({ max: null })} />}
                <button type="button" className="btn-text min-h-8" onClick={() => setParams(sort !== 'newest' ? { sort } : {}, { replace: true })}>
                  {t('Clear filters')}
                </button>
              </div>
            )}
          </div>

          <div className="pt-8">
            {status === 'loading' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="border border-outline-variant">
                    <div className="skeleton aspect-[4/5]" />
                    <div className="space-y-2 p-4">
                      <div className="skeleton h-4 w-2/3" />
                      <div className="skeleton h-3 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {status === 'error' && <ErrorState message={t('We couldn’t load the catalogue. Please check your connection and try again.')} onRetry={load} />}
            {status === 'ready' && results.length === 0 && (
              <EmptyState
                icon={<SearchX size={32} />}
                title={t('No garments match your search')}
                action={
                  <button type="button" className="btn-primary" onClick={() => setParams({}, { replace: true })}>
                    {t('Clear filters')}
                  </button>
                }
              >
                {t('Try a different keyword or remove some filters.')}
              </EmptyState>
            )}
            {status === 'ready' && results.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {pageItems.map((g) => (
                    <ProductCard key={g.id} garment={g} />
                  ))}
                </div>
                {pages > 1 && (
                  <nav aria-label={t('Pagination')} className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant pt-6">
                    <p className="label-caps text-secondary">
                      {t('Page {current} of {pages}', { current, pages })}
                    </p>
                    <div className="flex gap-1">
                      <button type="button" className="icon-btn border border-outline-variant" aria-label={t('Previous page')} disabled={current === 1} onClick={() => update({ page: String(current - 1) }, false)}>
                        <ChevronLeft size={16} />
                      </button>
                      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          aria-current={p === current ? 'page' : undefined}
                          aria-label={t('Page {p}', { p })}
                          onClick={() => {
                            update({ page: String(p) }, false);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`h-11 w-11 border text-body-sm ${p === current ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant hover:border-primary'}`}
                        >
                          {p}
                        </button>
                      ))}
                      <button type="button" className="icon-btn border border-outline-variant" aria-label={t('Next page')} disabled={current === pages} onClick={() => update({ page: String(current + 1) }, false)}>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label={t('Garment filters')}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowFilters(false)} />
          <div className="animate-fade-in relative ml-auto flex h-full w-full max-w-sm flex-col bg-surface-container-lowest">
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-3">
              <span className="text-headline-md">{t('Filters')}</span>
              <button type="button" className="icon-btn" aria-label={t('Close filters')} onClick={() => setShowFilters(false)} autoFocus>
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterPanel}</div>
            <div className="border-t border-outline-variant p-5">
              <button type="button" className="btn-primary w-full" onClick={() => setShowFilters(false)}>
                {tn(results.length, 'Show {n} garment', 'Show {n} garments')}
              </button>
            </div>
          </div>
        </div>
      )}
    </CustomerLayout>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="chip border border-outline-variant bg-surface-container-lowest py-1 text-on-surface">
      {label}
      <button type="button" onClick={onRemove} aria-label={t('Remove filter {label}', { label })} className="ml-1 hover:opacity-70">
        <X size={12} />
      </button>
    </span>
  );
}
