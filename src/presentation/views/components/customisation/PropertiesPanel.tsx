import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DesignElement, Patch, PrintArea } from '../../../../shared/types';
import { FONTS, INK_COLOURS, MAX_TEXT_CHARS, MAX_TEXT_PT, MIN_TEXT_PT, isInsideArea, measureText, rotatedHalfExtents } from '../../../utils/design';
import { SwatchButton } from '../common/Swatch';
import { cm, formatVND, clamp } from '../../../utils/format';
import { t } from '../../../../shared/i18n';

/** Keep an element inside the area by nudging its centre; returns null if it cannot fit at all. */
export function placeWithin(el: DesignElement, area: PrintArea): DesignElement | null {
  const { hx, hy } = rotatedHalfExtents(el);
  if (hx * 2 > area.widthCm + 0.01 || hy * 2 > area.heightCm + 0.01) return null;
  const n = { ...el, x: clamp(el.x, hx, area.widthCm - hx), y: clamp(el.y, hy, area.heightCm - hy) };
  return isInsideArea(n, area) ? n : null;
}

interface Props {
  element: DesignElement | null;
  area: PrintArea;
  patches: Patch[];
  onUpdate: (el: DesignElement, coalesceKey?: string) => void;
  onReject: (msg: string) => void;
  onDelete: (id: string) => void;
  onAddPatch: (p: Patch) => void;
  patchLibraryRef: React.RefObject<HTMLDivElement | null>;
}

export function PropertiesPanel({ element, area, patches, onUpdate, onReject, onDelete, onAddPatch, patchLibraryRef }: Props) {
  const [textMsg, setTextMsg] = useState('');
  const [sizeMsg, setSizeMsg] = useState('');
  const [sizeDraft, setSizeDraft] = useState<string | null>(null);
  const maxMsg = t('Maximum {n} characters', { n: MAX_TEXT_CHARS });

  const apply = (n: DesignElement, key: string) => {
    const placed = placeWithin(n, area);
    if (!placed) {
      onReject(t('The element exceeds the print area. Reduce its size or content.'));
      return false;
    }
    onUpdate(placed, key);
    return true;
  };

  const el = element;
  const typeLabel = el ? (el.type === 'text' ? t('Text') : el.type === 'patch' ? t('Patch') : t('Image')) : t('No element selected');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-headline-md">{t('Element properties')}</h2>
        <p className="label-caps mt-1 text-secondary">{typeLabel}</p>
      </div>

      {!el && <p className="text-body-sm text-secondary">{t('Select an element on the garment to edit it, or use the tools on the left to add text, an image or a patch.')}</p>}

      {el?.type === 'text' && (
        <>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="text-content" className="label-caps text-on-surface-variant">{t('Content')}</label>
              <span className={`label-micro ${(el.text ?? '').length >= MAX_TEXT_CHARS ? 'text-error' : 'text-secondary'}`}>
                {(el.text ?? '').length} / {MAX_TEXT_CHARS}
              </span>
            </div>
            {/* AC-18 / FR-20: the browser blocks the 201st character; the existing text is kept. */}
            <textarea
              id="text-content"
              rows={3}
              className="field resize-y"
              value={el.text}
              maxLength={MAX_TEXT_CHARS}
              aria-describedby="text-msg"
              onBeforeInput={(e) => {
                const ta = e.currentTarget;
                const selected = ta.selectionEnd - ta.selectionStart;
                if (ta.value.length - selected >= MAX_TEXT_CHARS) setTextMsg(maxMsg);
              }}
              onPaste={(e) => {
                const ta = e.currentTarget;
                const pasted = e.clipboardData.getData('text').length;
                if (ta.value.length - (ta.selectionEnd - ta.selectionStart) + pasted > MAX_TEXT_CHARS) setTextMsg(maxMsg);
              }}
              onChange={(e) => {
                const v = e.target.value;
                // Safety net only: never replace the text with a cut or empty value.
                if (v.length > MAX_TEXT_CHARS) {
                  setTextMsg(maxMsg);
                  return;
                }
                setTextMsg(v.length === MAX_TEXT_CHARS ? maxMsg : '');
                const dims = measureText(v, el.font, el.sizePt ?? 24);
                apply({ ...el, text: v, ...dims }, `text:${el.id}`);
              }}
            />
            <p id="text-msg" className={textMsg ? 'field-error' : 'sr-only'} aria-live="polite">{textMsg}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="text-font" className="field-label">{t('Font')}</label>
              <select
                id="text-font"
                className="field"
                value={el.font}
                onChange={(e) => apply({ ...el, font: e.target.value, ...measureText(el.text ?? '', e.target.value, el.sizePt ?? 24) }, `font:${el.id}`)}
              >
                {FONTS.map((f) => (
                  <option key={f.id} value={f.id}>{t(f.label)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="text-size" className="field-label">{t('Text size (pt)')}</label>
              <input
                id="text-size"
                type="number"
                min={MIN_TEXT_PT}
                max={MAX_TEXT_PT}
                step={1}
                className="field"
                aria-describedby="size-msg"
                aria-invalid={!!sizeMsg}
                value={sizeDraft ?? el.sizePt}
                onChange={(e) => {
                  setSizeDraft(e.target.value);
                  const n = Number(e.target.value);
                  if (!e.target.value || Number.isNaN(n)) return;
                  if (n < MIN_TEXT_PT) {
                    setSizeMsg(t('Minimum text size is {n} pt', { n: MIN_TEXT_PT }));
                    return;
                  }
                  const sz = Math.min(MAX_TEXT_PT, n);
                  setSizeMsg('');
                  apply({ ...el, sizePt: sz, ...measureText(el.text ?? '', el.font, sz) }, `size:${el.id}`);
                }}
                onBlur={() => {
                  // FR-20 / AF3: below 6 pt the text is kept at 6 pt
                  if (sizeDraft !== null && (Number(sizeDraft) < MIN_TEXT_PT || !sizeDraft)) {
                    apply({ ...el, sizePt: MIN_TEXT_PT, ...measureText(el.text ?? '', el.font, MIN_TEXT_PT) }, `size:${el.id}`);
                  }
                  setSizeDraft(null);
                }}
              />
            </div>
          </div>
          <p id="size-msg" className={sizeMsg ? 'field-error -mt-4' : 'sr-only'} aria-live="polite">{sizeMsg}</p>
          <fieldset>
            <legend className="field-label">{t('Ink colour')}</legend>
            <div className="flex flex-wrap gap-2">
              {INK_COLOURS.map((c) => (
                <SwatchButton key={c.hex} colour={{ ...c, name: t(c.name) }} selected={el.color?.toUpperCase() === c.hex} onClick={() => apply({ ...el, color: c.hex }, `color:${el.id}`)} />
              ))}
            </div>
          </fieldset>
        </>
      )}

      {el && el.type !== 'text' && (
        <>
          <div className="flex items-center gap-3 border border-outline-variant bg-surface-container-low p-3">
            <img src={el.src} alt="" className="h-12 w-12 object-contain" />
            <div className="min-w-0">
              <p className="truncate text-body-sm font-medium">{el.type === 'patch' ? t(el.name ?? '') : el.name}</p>
              {el.type === 'patch' && <p className="text-body-sm text-secondary">{formatVND(el.patchPrice ?? 0)}</p>}
            </div>
          </div>
          <div>
            <label htmlFor="el-width" className="field-label">{t('Print width (cm)')}</label>
            <input
              id="el-width"
              type="number"
              min={0.5}
              step={0.5}
              className="field"
              value={Math.round(el.w * 10) / 10}
              onChange={(e) => {
                const w = Number(e.target.value);
                if (!w || w < 0.5) return;
                apply({ ...el, w, h: (el.h / el.w) * w }, `w:${el.id}`);
              }}
            />
            <p className="mt-1 text-body-sm text-secondary">{t('Aspect ratio is kept.')}</p>
          </div>
        </>
      )}

      {el && (
        <>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="el-rot" className="label-caps text-on-surface-variant">{t('Rotation')}</label>
              <span className="label-micro text-secondary">{el.rotation}°</span>
            </div>
            <input id="el-rot" type="range" min={-180} max={180} step={1} className="w-full" value={el.rotation} onChange={(e) => apply({ ...el, rotation: Number(e.target.value) }, `rot:${el.id}`)} />
          </div>
          <dl className="grid grid-cols-2 gap-px border border-outline-variant bg-outline-variant text-body-sm">
            <div className="bg-surface-container-lowest p-3">
              <dt className="label-micro text-secondary">{t('Print size')}</dt>
              <dd className="mt-1 font-medium">
                {cm(el.w)} × {cm(el.h)} cm
              </dd>
            </div>
            <div className="bg-surface-container-lowest p-3">
              <dt className="label-micro text-secondary">{t('Position (centre)')}</dt>
              <dd className="mt-1 font-medium">
                {cm(el.x)}, {cm(el.y)} cm
              </dd>
            </div>
          </dl>
          <button type="button" className="btn-secondary w-full" onClick={() => onDelete(el.id)}>
            <Trash2 size={16} aria-hidden /> {t('Delete element')}
          </button>
        </>
      )}

      <div ref={patchLibraryRef} tabIndex={-1} className="border-t border-outline-variant pt-6 outline-none" id="patch-library">
        <h3 className="label-caps mb-3">{t('Patch library')}</h3>
        {patches.length === 0 ? (
          <p className="text-body-sm text-secondary">{t('The patch library is empty.')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {patches.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onAddPatch(p)}
                className="flex flex-col items-center gap-2 border border-outline-variant bg-surface-container-lowest p-3 text-center transition-colors hover:border-primary"
                aria-label={t('Add patch {name}, {price}', { name: t(p.name), price: formatVND(p.price) })}
              >
                <img src={p.image} alt="" className="h-14 w-full object-contain" />
                <span className="text-body-sm leading-tight">{t(p.name)}</span>
                <span className="label-micro text-secondary">
                  {p.widthCm}×{p.heightCm} cm · {formatVND(p.price)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
