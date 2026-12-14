import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { AdminLayout, StatusPill } from '../../components/admin/AdminLayout';
import { GarmentForm, emptyGarment } from '../../components/admin/GarmentForm';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/States';
import { ProductImage } from '../../components/products/ProductImage';
import { useGarments, usePatches } from '../../../model/serverData';
import { removePatch, saveGarment, savePatch, setGarmentActive } from '../../../controllers/catalogueController';
import { totalStock } from '../../../../shared/rules/stock';
import { useUI } from '../../context/UIContext';
import { CATEGORY_LABEL } from '../../../../shared/reference/silhouettes';
import type { Category, Garment, Patch } from '../../../../shared/types';
import { formatVND } from '../../../utils/format';
import { fileToDataUrl } from '../../../utils/design';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { t, tn } from '../../../../shared/i18n';

export default function AdminCataloguePage() {
  useDocumentTitle(t('Manage catalogue'));
  const garments = useGarments();
  const patches = usePatches();
  const { toast, confirm } = useUI();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'' | Category>('');
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [editing, setEditing] = useState<Garment | null>(null);
  const [patchEditing, setPatchEditing] = useState<Patch | null>(null);

  const list = useMemo(() => {
    const nq = q.trim().toLowerCase();
    return garments.filter(
      (g) =>
        (!nq || g.name.toLowerCase().includes(nq) || g.id.toLowerCase().includes(nq)) &&
        (!cat || g.category === cat) &&
        (!status || (status === 'active' ? g.active : !g.active)),
    );
  }, [garments, q, cat, status]);

  const onSave = async (g: Garment) => {
    await saveGarment(g);
    setEditing(null);
    toast(t('Garment saved and stock synced.'));
  };

  const onToggleActive = async (g: Garment) => {
    if (g.active) {
      const ok = await confirm({
        title: t('Deactivate garment?'),
        message: t('{name} will be hidden from the catalogue and search and can no longer be customised. Existing carts and orders containing it are not affected.', { name: t(g.name) }),
        confirmLabel: t('Deactivate'),
        danger: true,
      });
      if (!ok) return;
      setGarmentActive(g.id, false);
      toast(t('{name} deactivated.', { name: t(g.name) }));
    } else {
      setGarmentActive(g.id, true);
      toast(t('{name} is visible in the catalogue again.', { name: t(g.name) }));
    }
  };

  const stockTone = (g: Garment) => {
    const n = totalStock(g);
    return n === 0 ? 'error' : n <= 10 ? 'warn' : 'neutral';
  };

  return (
    <AdminLayout>
      <div className="flex flex-col gap-10">
        <section aria-labelledby="cat-title">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant pb-6">
            <div>
              <p className="label-caps text-secondary">{t('Inventory & assets')}</p>
              <h1 id="cat-title" className="mt-1 text-headline-m md:text-headline-lg">{t('Manage catalogue')}</h1>
            </div>
            <button type="button" className="btn-primary" onClick={() => setEditing(emptyGarment())}>
              <Plus size={16} aria-hidden /> {t('Add new garment')}
            </button>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <label htmlFor="admin-search" className="sr-only">{t('Search by garment name or ID')}</label>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" aria-hidden />
              <input id="admin-search" type="search" className="field pl-9" placeholder={t('Search by garment name or ID')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <label className="sr-only" htmlFor="admin-cat">{t('Filter by category')}</label>
            <select id="admin-cat" className="field" value={cat} onChange={(e) => setCat(e.target.value as Category | '')}>
              <option value="">{t('All categories')}</option>
              {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                <option key={c} value={c}>{t(CATEGORY_LABEL[c])}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="admin-status">{t('Filter by status')}</label>
            <select id="admin-status" className="field" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="">{t('All statuses')}</option>
              <option value="active">{t('Active')}</option>
              <option value="inactive">{t('Inactive')}</option>
            </select>
          </div>
          <p className="mb-3 text-body-sm text-secondary" aria-live="polite">{tn(list.length, '{n} garment', '{n} garments')}</p>

          {list.length === 0 ? (
            <EmptyState title={t('No garments found')}>{t('Try a different keyword or filter.')}</EmptyState>
          ) : (
            <>
              {/* table on md+ */}
              <div className="hidden overflow-x-auto border border-outline-variant bg-surface-container-lowest xl:block">
                <table className="w-full text-body-sm">
                  <caption className="sr-only">{t('Garment list')}</caption>
                  <thead className="border-b border-outline-variant">
                    <tr className="text-left">
                      {['Image', 'Garment name', 'Category', 'Price', 'Stock', 'Status', 'Actions'].map((h) => (
                        <th key={h} scope="col" className={`label-micro px-4 py-3 text-secondary ${h === 'Actions' ? 'text-right' : ''}`}>{t(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {list.map((g) => (
                      <tr key={g.id} className={g.active ? '' : 'bg-surface-container-low text-secondary'}>
                        <td className="px-4 py-2">
                          <div className="h-14 w-12 bg-surface-container-low">
                            <ProductImage garment={g} imageIndex={g.images.length ? 0 : undefined} />
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <p className="font-medium text-on-surface">{t(g.name)}</p>
                          <p className="label-micro text-secondary">{g.id}</p>
                        </td>
                        <td className="px-4 py-2">{t(CATEGORY_LABEL[g.category])}</td>
                        <td className="px-4 py-2">{formatVND(g.price)}</td>
                        <td className="px-4 py-2">
                          <StatusPill tone={stockTone(g)}>{totalStock(g)}</StatusPill>
                        </td>
                        <td className="px-4 py-2">
                          <StatusPill tone={g.active ? 'active' : 'inactive'}>{g.active ? t('Active') : t('Inactive')}</StatusPill>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <div className="flex justify-end gap-1">
                            <button type="button" className="btn-text min-h-9 text-on-surface" onClick={() => setEditing(g)} aria-label={t('Edit {name}', { name: t(g.name) })}>
                              <Pencil size={14} aria-hidden /> {t('Edit')}
                            </button>
                            <button type="button" className={`btn-text min-h-9 ${g.active ? 'text-error hover:text-error' : ''}`} onClick={() => onToggleActive(g)} aria-label={g.active ? t('Deactivate {name}', { name: t(g.name) }) : t('Reactivate {name}', { name: t(g.name) })}>
                              {g.active ? t('Deactivate') : t('Reactivate')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* cards on mobile */}
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
                {list.map((g) => (
                  <li key={g.id} className="flex gap-3 border border-outline-variant bg-surface-container-lowest p-3">
                    <div className="h-20 w-16 shrink-0 bg-surface-container-low">
                      <ProductImage garment={g} imageIndex={g.images.length ? 0 : undefined} />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1 text-body-sm">
                      <p className="font-medium">{t(g.name)}</p>
                      <p className="text-secondary">
                        {t(CATEGORY_LABEL[g.category])} · {formatVND(g.price)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <StatusPill tone={stockTone(g)}>{t('Stock {n}', { n: totalStock(g) })}</StatusPill>
                        <StatusPill tone={g.active ? 'active' : 'inactive'}>{g.active ? t('Active') : t('Inactive')}</StatusPill>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className="btn-text min-h-9 text-on-surface" onClick={() => setEditing(g)}>{t('Edit')}</button>
                        <button type="button" className={`btn-text min-h-9 ${g.active ? 'text-error' : ''}`} onClick={() => onToggleActive(g)}>{g.active ? t('Deactivate') : t('Reactivate')}</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section id="patches" className="scroll-mt-24" aria-labelledby="patch-title">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant pb-6">
            <div>
              <p className="label-caps text-secondary">{t('Design assets')}</p>
              <h2 id="patch-title" className="mt-1 text-headline-m">{t('Patch library')}</h2>
            </div>
            <button type="button" className="btn-secondary" onClick={() => setPatchEditing({ id: '', name: '', image: '', widthCm: 6, heightCm: 6, price: 40000 })}>
              <Plus size={16} aria-hidden /> {t('Add patch')}
            </button>
          </div>
          {patches.length === 0 ? (
            <EmptyState title={t('The patch library is empty.')}>{t('Add patches so customers can place them on garments.')}</EmptyState>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {patches.map((p) => (
                <li key={p.id} className="flex items-center gap-4 border border-outline-variant bg-surface-container-lowest p-4">
                  <img src={p.image} alt={t('Patch {name}', { name: t(p.name) })} className="h-16 w-16 shrink-0 object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-medium">{t(p.name)}</p>
                    <p className="text-body-sm text-secondary">
                      {p.widthCm} × {p.heightCm} cm · {formatVND(p.price)}
                    </p>
                    <div className="mt-1 flex gap-2">
                      <button type="button" className="btn-text min-h-8 text-on-surface" onClick={() => setPatchEditing(p)} aria-label={t('Edit patch {name}', { name: t(p.name) })}>
                        <Pencil size={12} aria-hidden /> {t('Edit')}
                      </button>
                      <button
                        type="button"
                        className="btn-text min-h-8 text-error hover:text-error"
                        aria-label={t('Delete patch {name}', { name: t(p.name) })}
                        onClick={async () => {
                          const ok = await confirm({ title: t('Delete patch?'), message: t('Patch “{name}” will be removed from the library. Designs already in carts or orders are not affected.', { name: t(p.name) }), confirmLabel: t('Delete patch'), danger: true });
                          if (ok) {
                            removePatch(p.id);
                            toast(t('Patch deleted.'));
                          }
                        }}
                      >
                        <Trash2 size={12} aria-hidden /> {t('Delete')}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? t('Edit: {name}', { name: t(editing.name) }) : t('Add new garment')} size="xl">
        {editing && <GarmentForm initial={editing} onCancel={() => setEditing(null)} onSave={onSave} />}
      </Modal>
      <Modal open={!!patchEditing} onClose={() => setPatchEditing(null)} title={patchEditing?.id ? t('Edit patch') : t('Add patch')} size="sm">
        {patchEditing && (
          <PatchForm
            initial={patchEditing}
            onCancel={() => setPatchEditing(null)}
            onSave={(p) => {
              savePatch(p);
              setPatchEditing(null);
              toast(t('Patch saved.'));
            }}
          />
        )}
      </Modal>
    </AdminLayout>
  );
}

function PatchForm({ initial, onCancel, onSave }: { initial: Patch; onCancel: () => void; onSave: (p: Patch) => void }) {
  const [p, setP] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!p.name.trim()) er.name = t('Please enter a patch name.');
    if (!p.image) er.image = t('Please upload a PNG image (max 5 MB).');
    if (!(p.widthCm > 0) || !(p.heightCm > 0)) er.size = t('Dimensions must be greater than 0.');
    if (!(p.price >= 0)) er.price = t('Price cannot be negative.');
    setErrors(er);
    if (!Object.keys(er).length) onSave({ ...p, name: p.name.trim() });
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div>
        <label htmlFor="pf-name" className="field-label">{t('Patch name')} *</label>
        <input id="pf-name" className="field" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'pf-name-err' : undefined} />
        {errors.name && <p id="pf-name-err" className="field-error">{errors.name}</p>}
      </div>
      <div>
        <span className="field-label">{t('PNG image')} *</span>
        <div className="flex items-center gap-3">
          {p.image ? <img src={p.image} alt={t('Patch preview')} className="h-16 w-16 border border-outline-variant object-contain" /> : <div className="h-16 w-16 border border-dashed border-outline-variant" />}
          <label className="btn-secondary cursor-pointer">
            <Upload size={14} aria-hidden /> {t('Choose PNG image')}
            <input
              type="file"
              accept=".png,image/png"
              className="sr-only"
              aria-invalid={!!errors.image}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (f.type !== 'image/png' || f.size > 5 * 1024 * 1024) {
                  setErrors((x) => ({ ...x, image: t('Only PNG images up to 5 MB are accepted.') }));
                  return;
                }
                try {
                  const url = await fileToDataUrl(f, 400);
                  setErrors((x) => ({ ...x, image: '' }));
                  setP((x) => ({ ...x, image: url }));
                } catch {
                  setErrors((x) => ({ ...x, image: t('Image upload failed. Please try again.') }));
                }
              }}
            />
          </label>
        </div>
        {errors.image && <p className="field-error">{errors.image}</p>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label htmlFor="pf-w" className="field-label">{t('Width (cm)')}</label>
          <input id="pf-w" type="number" min={1} step={0.5} className="field" value={p.widthCm} onChange={(e) => setP({ ...p, widthCm: Number(e.target.value) })} aria-invalid={!!errors.size} />
        </div>
        <div>
          <label htmlFor="pf-h" className="field-label">{t('Height (cm)')}</label>
          <input id="pf-h" type="number" min={1} step={0.5} className="field" value={p.heightCm} onChange={(e) => setP({ ...p, heightCm: Number(e.target.value) })} aria-invalid={!!errors.size} />
        </div>
        <div>
          <label htmlFor="pf-price" className="field-label">{t('Price (₫)')}</label>
          <input id="pf-price" type="number" min={0} step={1000} className="field" value={p.price} onChange={(e) => setP({ ...p, price: Number(e.target.value) })} aria-invalid={!!errors.price} />
        </div>
      </div>
      {errors.size && <p className="field-error">{errors.size}</p>}
      {errors.price && <p className="field-error">{errors.price}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-secondary" onClick={onCancel}>{t('Cancel')}</button>
        <button type="submit" className="btn-primary">{t('Save patch')}</button>
      </div>
    </form>
  );
}
