import { useMemo, useState, type FormEvent } from 'react';
import { Loader2, Plus, Upload, X } from 'lucide-react';
import type { Category, Garment, GarmentColour, Side, Size } from '../../../../shared/types';
import { ALL_SIZES, COLOURS } from '../../../../shared/reference/catalogueOptions';
import { CATEGORY_LABEL, DEFAULT_PRINT_AREAS, SIDE_LABEL } from '../../../../shared/reference/silhouettes';
import { fileToDataUrl } from '../../../utils/design';
import { GarmentView } from '../products/GarmentView';
import { uid } from '../../../../shared/hash';
import { t } from '../../../../shared/i18n';

const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function emptyGarment(): Garment {
  return {
    id: '',
    name: '',
    category: 'tshirt',
    description: '',
    material: '',
    price: 0,
    colours: [COLOURS.black],
    sizes: ['S', 'M', 'L'],
    stock: { black: { S: 0, M: 0, L: 0 } },
    printAreas: structuredClone(DEFAULT_PRINT_AREAS.tshirt),
    images: [],
    modelFile: '',
    active: true,
    createdAt: new Date().toISOString(),
  };
}

interface Props {
  initial: Garment;
  onCancel: () => void;
  onSave: (g: Garment) => Promise<void>;
}

export function GarmentForm({ initial, onCancel, onSave }: Props) {
  const isNew = !initial.id;
  const [g, setG] = useState<Garment>(() => structuredClone(initial));
  const [priceText, setPriceText] = useState(initial.id ? String(initial.price) : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState({ name: '', hex: '#8a6f4d' });

  const set = <K extends keyof Garment>(k: K, v: Garment[K]) => setG((x) => ({ ...x, [k]: v }));

  const stockOf = (c: string, s: Size) => g.stock[c]?.[s];
  const setStock = (c: string, s: Size, v: number) => setG((x) => ({ ...x, stock: { ...x.stock, [c]: { ...x.stock[c], [s]: v } } }));

  const toggleSize = (s: Size) => set('sizes', g.sizes.includes(s) ? g.sizes.filter((x) => x !== s) : ALL_SIZES.filter((x) => x === s || g.sizes.includes(x)));
  const toggleColour = (c: GarmentColour) => {
    if (g.colours.some((x) => x.id === c.id)) set('colours', g.colours.filter((x) => x.id !== c.id));
    else setG((x) => ({ ...x, colours: [...x.colours, c], stock: { ...x.stock, [c.id]: x.stock[c.id] ?? {} } }));
  };
  const palette = useMemo(() => {
    const extra = g.colours.filter((c) => !COLOURS[c.id]);
    return [...Object.values(COLOURS), ...extra];
  }, [g.colours]);

  const onImages = async (files: FileList | null) => {
    if (!files) return;
    const bad = Array.from(files).filter((f) => !IMG_TYPES.includes(f.type));
    if (bad.length) {
      setErrors((e) => ({ ...e, images: t('Only JPG, PNG or WEBP images are accepted.') }));
      return;
    }
    try {
      const urls = await Promise.all(Array.from(files).map((f) => fileToDataUrl(f, 700)));
      setErrors((e) => ({ ...e, images: '' }));
      set('images', [...g.images, ...urls]);
    } catch {
      setErrors((e) => ({ ...e, images: t('Image upload failed. Please try again.') }));
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!g.name.trim()) e.name = t('Please enter a garment name.');
    if (!g.description.trim()) e.description = t('Please enter a description.');
    if (priceText.trim() === '') e.price = t('Please enter a price.');
    else if (Number.isNaN(Number(priceText))) e.price = t('Price must be a number.');
    else if (Number(priceText) < 0) e.price = t('Price cannot be negative.');
    if (isNew && g.images.length === 0) e.images = t('At least one garment image is required (JPG, PNG or WEBP).');
    if (!g.sizes.length) e.sizes = t('Select at least one size.');
    if (!g.colours.length) e.colours = t('Select at least one colour.');
    if (isNew && !g.modelFile) e.modelFile = t('Please upload a 3D model file (.glb or .gltf).');
    for (const side of ['front', 'back'] as Side[]) {
      const a = g.printAreas[side];
      if (!(a.widthCm > 0) || !(a.heightCm > 0)) e[`area-${side}`] = t('Print area dimensions must be greater than 0.');
    }
    for (const c of g.colours) for (const s of g.sizes) {
      const v = stockOf(c.id, s);
      if (v === undefined || Number.isNaN(v)) e.stock = t('Enter stock for every size–colour combination.');
      else if (v < 0) e.stock = t('Stock cannot be negative.');
      else if (!Number.isInteger(v)) e.stock = t('Stock must be a whole number.');
    }
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], [data-error="true"]')?.focus());
      return;
    }
    // keep only stock for selected colours / sizes
    const stock: Garment['stock'] = {};
    for (const c of g.colours) {
      stock[c.id] = {};
      for (const s of g.sizes) stock[c.id][s] = stockOf(c.id, s) ?? 0;
    }
    setBusy(true);
    await onSave({ ...g, name: g.name.trim(), price: Number(priceText), stock });
    setBusy(false);
  };

  const err = (k: string) => errors[k] ? <p id={`err-${k}`} className="field-error">{errors[k]}</p> : null;
  const sectionCls = 'flex flex-col gap-4 border-t border-outline-variant pt-6';

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="gf-name" className="field-label">{t('Garment name')} *</label>
          <input id="gf-name" className="field" value={g.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'err-name' : undefined} />
          {err('name')}
        </div>
        <div>
          <label htmlFor="gf-cat" className="field-label">{t('Category')} *</label>
          <select
            id="gf-cat"
            className="field"
            value={g.category}
            onChange={(e) => {
              const c = e.target.value as Category;
              setG((x) => ({ ...x, category: c, printAreas: structuredClone(DEFAULT_PRINT_AREAS[c]) }));
            }}
          >
            {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
              <option key={c} value={c}>{t(CATEGORY_LABEL[c])}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="gf-price" className="field-label">{t('Price (₫)')} *</label>
          <input id="gf-price" type="number" inputMode="numeric" step={1000} className="field" value={priceText} onChange={(e) => setPriceText(e.target.value)} aria-invalid={!!errors.price} aria-describedby={errors.price ? 'err-price' : undefined} placeholder="390000" />
          {err('price')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="gf-desc" className="field-label">{t('Description')} *</label>
          <textarea id="gf-desc" rows={3} className="field" value={g.description} onChange={(e) => set('description', e.target.value)} aria-invalid={!!errors.description} aria-describedby={errors.description ? 'err-description' : undefined} />
          {err('description')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="gf-mat" className="field-label">{t('Material')}</label>
          <input id="gf-mat" className="field" value={g.material} onChange={(e) => set('material', e.target.value)} placeholder="Cotton 280gsm" />
        </div>
      </section>

      <section className={sectionCls} aria-labelledby="gf-img-title">
        <h3 id="gf-img-title" className="label-caps">{t('Garment images')} {isNew && '*'}</h3>
        <div className="flex flex-wrap gap-3">
          {g.images.map((src, i) => (
            <div key={i} className="relative h-24 w-24 border border-outline-variant">
              <img src={src} alt={t('Garment image {n}', { n: i + 1 })} className="h-full w-full object-cover" />
              <button type="button" className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center bg-primary text-on-primary" aria-label={t('Remove image {n}', { n: i + 1 })} onClick={() => set('images', g.images.filter((_, j) => j !== i))}>
                <X size={12} />
              </button>
            </div>
          ))}
          {!g.images.length && !isNew && (
            <div className="h-24 w-24 border border-dashed border-outline-variant bg-surface-container-low" title={t('Default image (rendered from template)')}>
              <GarmentView category={g.category} colourHex={g.colours[0]?.hex ?? '#ddd'} title={t('Default image (rendered from template)')} className="h-full w-full p-2" />
            </div>
          )}
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-outline text-center text-label-micro uppercase text-secondary hover:border-primary hover:text-on-surface" data-error={!!errors.images}>
            <Upload size={18} aria-hidden /> {t('Upload image')}
            <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple className="sr-only" aria-invalid={!!errors.images} aria-describedby={errors.images ? 'err-images' : undefined} onChange={(e) => { onImages(e.target.files); e.target.value = ''; }} />
          </label>
        </div>
        <p className="text-body-sm text-secondary">{t('JPG, PNG or WEBP.')} {!isNew && t('Without an image, a template rendering is used.')}</p>
        {err('images')}
      </section>

      <section className={sectionCls}>
        <fieldset>
          <legend className="label-caps mb-3">{t('Available sizes')} *</legend>
          <div className="flex flex-wrap gap-2">
            {ALL_SIZES.map((s) => (
              <label key={s} className={`flex min-h-10 min-w-14 cursor-pointer items-center justify-center gap-2 border px-3 text-body-sm ${g.sizes.includes(s) ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant'}`}>
                <input type="checkbox" className="sr-only" checked={g.sizes.includes(s)} onChange={() => toggleSize(s)} />
                {s}
              </label>
            ))}
          </div>
          {err('sizes')}
        </fieldset>
        <fieldset>
          <legend className="label-caps mb-3">{t('Available colours')} *</legend>
          <div className="flex flex-wrap gap-2">
            {palette.map((c) => {
              const on = g.colours.some((x) => x.id === c.id);
              return (
                <label key={c.id} className={`flex min-h-10 cursor-pointer items-center gap-2 border px-3 text-body-sm ${on ? 'border-primary' : 'border-outline-variant text-secondary'}`}>
                  <input type="checkbox" checked={on} onChange={() => toggleColour(c)} className="h-4 w-4" />
                  <span className="inline-block h-4 w-4 border border-outline-variant" style={{ background: c.hex }} aria-hidden />
                  {t(c.name)}
                </label>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="gf-cname" className="label-micro mb-1 block text-secondary">{t('New colour')}</label>
              <input id="gf-cname" className="field w-40" value={custom.name} onChange={(e) => setCustom((c) => ({ ...c, name: e.target.value }))} placeholder={t('Earth brown')} />
            </div>
            <div>
              <label htmlFor="gf-chex" className="label-micro mb-1 block text-secondary">{t('Hex code')}</label>
              <input id="gf-chex" type="color" className="h-11 w-16 border border-outline-variant bg-surface-container-lowest p-1" value={custom.hex} onChange={(e) => setCustom((c) => ({ ...c, hex: e.target.value }))} />
            </div>
            <button
              type="button"
              className="btn-secondary min-h-11"
              disabled={!custom.name.trim()}
              onClick={() => {
                toggleColour({ id: 'c' + uid(), name: custom.name.trim(), hex: custom.hex.toUpperCase() });
                setCustom({ name: '', hex: '#8a6f4d' });
              }}
            >
              <Plus size={14} aria-hidden /> {t('Add colour')}
            </button>
          </div>
          {err('colours')}
        </fieldset>
      </section>

      <section className={sectionCls} aria-labelledby="gf-area-title">
        <h3 id="gf-area-title" className="label-caps">{t('Print areas (maximum print size)')}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(['front', 'back'] as Side[]).map((side) => (
            <div key={side} className="flex gap-4 border border-outline-variant p-3">
              <div className="h-28 w-24 shrink-0 bg-surface-container-low">
                <GarmentView category={g.category} colourHex={g.colours[0]?.hex ?? '#ddd'} side={side} printArea={g.printAreas[side]} showPrintArea title={t('{side} print area outline', { side: t(SIDE_LABEL[side]) })} className="h-full w-full" />
              </div>
              <div className="flex flex-1 flex-col gap-2">
                <p className="text-body-sm font-medium">{t(SIDE_LABEL[side])}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['widthCm', 'heightCm'] as const).map((k) => (
                    <div key={k}>
                      <label htmlFor={`gf-${side}-${k}`} className="label-micro mb-1 block text-secondary">{k === 'widthCm' ? t('Width (cm)') : t('Height (cm)')}</label>
                      <input
                        id={`gf-${side}-${k}`}
                        type="number"
                        min={1}
                        step={0.5}
                        className="field"
                        value={g.printAreas[side][k]}
                        aria-invalid={!!errors[`area-${side}`]}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setG((x) => {
                            const a = { ...x.printAreas[side], [k]: v };
                            // keep the outline proportional to the entered size
                            if (k === 'heightCm' && a.widthCm > 0) a.h = (a.w * v) / a.widthCm;
                            if (k === 'widthCm' && v > 0) a.h = (a.w * a.heightCm) / v;
                            return { ...x, printAreas: { ...x.printAreas, [side]: a } };
                          });
                        }}
                      />
                    </div>
                  ))}
                </div>
                {err(`area-${side}`)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={sectionCls}>
        <div>
          <label htmlFor="gf-model" className="field-label">{t('3D model')} {isNew && '*'}</label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="btn-secondary cursor-pointer" data-error={!!errors.modelFile}>
              <Upload size={14} aria-hidden /> {t('Choose .glb / .gltf file')}
              <input
                id="gf-model"
                type="file"
                accept=".glb,.gltf"
                className="sr-only"
                aria-invalid={!!errors.modelFile}
                aria-describedby={errors.modelFile ? 'err-modelFile' : undefined}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (!/\.(glb|gltf)$/i.test(f.name)) setErrors((x) => ({ ...x, modelFile: t('Only .glb or .gltf files are accepted.') }));
                  else {
                    setErrors((x) => ({ ...x, modelFile: '' }));
                    set('modelFile', f.name);
                  }
                }}
              />
            </label>
            <span className="text-body-sm text-secondary">{g.modelFile || t('No file yet')}</span>
          </div>
          <p className="mt-1 text-body-sm text-secondary">{t('This demo only stores the file name; the preview uses a built-in model for each category.')}</p>
          {err('modelFile')}
        </div>
      </section>

      <section className={sectionCls} aria-labelledby="gf-stock-title">
        <h3 id="gf-stock-title" className="label-caps">{t('Stock by size–colour')} *</h3>
        {g.colours.length && g.sizes.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-body-sm">
              <thead>
                <tr>
                  <th scope="col" className="label-micro py-2 pr-3 text-left text-secondary">{t('Colour')}</th>
                  {g.sizes.map((s) => (
                    <th key={s} scope="col" className="label-micro px-1 py-2 text-left text-secondary">{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {g.colours.map((c) => (
                  <tr key={c.id} className="border-t border-outline-variant">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">{t(c.name)}</th>
                    {g.sizes.map((s) => {
                      const v = stockOf(c.id, s);
                      return (
                        <td key={s} className="px-1 py-1">
                          <input
                            type="number"
                            step={1}
                            aria-label={t('Stock for {colour}, size {size}', { colour: t(c.name), size: s })}
                            className="field min-h-9 w-20 px-2 py-1"
                            value={v ?? ''}
                            aria-invalid={v !== undefined && v < 0}
                            onChange={(e) => setStock(c.id, s, e.target.value === '' ? NaN : Number(e.target.value))}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-body-sm text-secondary">{t('Select sizes and colours to enter stock.')}</p>
        )}
        {errors.stock && <p className="field-error" data-error="true" tabIndex={-1}>{errors.stock}</p>}
        <p className="text-body-sm text-secondary">{t('Stock is synced to the inventory system (simulated) on save.')}</p>
      </section>

      <section className={sectionCls}>
        <label className="flex items-center gap-3 text-body-sm">
          <input type="checkbox" className="h-4 w-4" checked={g.active} onChange={(e) => set('active', e.target.checked)} />
          {t('Show in catalogue (on sale)')}
        </label>
      </section>

      <div className="sticky bottom-0 -mx-5 flex flex-col-reverse gap-2 border-t border-outline-variant bg-surface-container-lowest px-5 py-4 sm:-mx-6 sm:flex-row sm:justify-end sm:px-6">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>{t('Cancel')}</button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden />} {t('Save garment')}
        </button>
      </div>
    </form>
  );
}
