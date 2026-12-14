import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { RotateCw, Maximize2 } from 'lucide-react';
import type { Category, DesignElement, PrintArea, Side } from '../../../../shared/types';
import { GarmentView } from '../products/GarmentView';
import { VIEWBOX } from '../../../../shared/reference/silhouettes';
import { MIN_TEXT_PT, MAX_TEXT_PT, fontCss, isInsideArea, measureText } from '../../../utils/design';
import { t } from '../../../../shared/i18n';

const PAD = 4;
const VW = VIEWBOX.w + PAD * 2;
const VH = VIEWBOX.h + PAD * 2;

interface Props {
  category: Category;
  colourHex: string;
  colourName: string;
  garmentName: string;
  side: Side;
  area: PrintArea;
  elements: DesignElement[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Called once per finished gesture with the new element (already validated). */
  onChange: (el: DesignElement) => void;
  onReject: (message: string) => void;
  onDelete: (id: string) => void;
}

type Gesture =
  | { kind: 'move'; id: string; startX: number; startY: number; orig: DesignElement }
  | { kind: 'resize'; id: string; cx: number; cy: number; startDist: number; orig: DesignElement }
  | { kind: 'rotate'; id: string; cx: number; cy: number; orig: DesignElement };

export function scaleElement(orig: DesignElement, k: number): { el: DesignElement; clampedText?: boolean } {
  if (orig.type === 'text') {
    const raw = (orig.sizePt ?? 24) * k;
    const sizePt = Math.round(Math.min(MAX_TEXT_PT, Math.max(MIN_TEXT_PT, raw)) * 10) / 10;
    const dims = measureText(orig.text ?? '', orig.font, sizePt);
    return { el: { ...orig, sizePt, ...dims }, clampedText: raw < MIN_TEXT_PT };
  }
  const minK = Math.max(0.5 / orig.w, 0.5 / orig.h);
  const kk = Math.max(k, minK);
  return { el: { ...orig, w: orig.w * kk, h: orig.h * kk } };
}

export function DesignCanvas({ category, colourHex, colourName, garmentName, side, area, elements, selectedId, onSelect, onChange, onReject, onDelete }: Props) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [pxPerCm, setPxPerCm] = useState(10);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [draft, setDraft] = useState<DesignElement | null>(null);

  useEffect(() => {
    const node = areaRef.current;
    if (!node) return;
    const ro = new ResizeObserver(() => setPxPerCm(node.clientWidth / area.widthCm));
    ro.observe(node);
    return () => ro.disconnect();
  }, [area.widthCm]);

  const visible = elements.filter((e) => e.side === side).map((e) => (draft && draft.id === e.id ? draft : e));
  const draftInvalid = draft ? !isInsideArea(draft, area) : false;

  const toCm = (clientX: number, clientY: number) => {
    const r = areaRef.current!.getBoundingClientRect();
    return { x: (clientX - r.left) / pxPerCm, y: (clientY - r.top) / pxPerCm };
  };

  const begin = (e: RPointerEvent, g: Gesture) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setGesture(g);
    setDraft(g.orig);
  };

  const onPointerMove = (e: RPointerEvent) => {
    if (!gesture) return;
    const p = toCm(e.clientX, e.clientY);
    const o = gesture.orig;
    if (gesture.kind === 'move') setDraft({ ...o, x: o.x + (p.x - gesture.startX), y: o.y + (p.y - gesture.startY) });
    if (gesture.kind === 'resize') {
      const d = Math.hypot(p.x - gesture.cx, p.y - gesture.cy);
      setDraft(scaleElement(o, d / Math.max(0.01, gesture.startDist)).el);
    }
    if (gesture.kind === 'rotate') {
      let deg = (Math.atan2(p.y - gesture.cy, p.x - gesture.cx) * 180) / Math.PI + 90;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      deg = ((Math.round(deg) % 360) + 360) % 360;
      setDraft({ ...o, rotation: deg > 180 ? deg - 360 : deg });
    }
  };

  const onPointerUp = (e: RPointerEvent) => {
    if (!gesture || !draft) return;
    const orig = gesture.orig;
    const changed = draft.x !== orig.x || draft.y !== orig.y || draft.w !== orig.w || draft.h !== orig.h || draft.rotation !== orig.rotation;
    if (changed) {
      if (isInsideArea(draft, area)) onChange(draft);
      else onReject(t('Elements must stay inside the print area — moved back to the last valid position.')); // FR-24
      if (gesture.kind === 'resize' && orig.type === 'text') {
        const raw = Math.hypot(toCm(e.clientX, e.clientY).x - gesture.cx, toCm(e.clientX, e.clientY).y - gesture.cy) / gesture.startDist;
        if (scaleElement(orig, raw).clampedText) onReject(t('Minimum text size is {n} pt', { n: MIN_TEXT_PT }));
      }
    }
    setGesture(null);
    setDraft(null);
  };

  const onKeyDown = (e: React.KeyboardEvent, el: DesignElement) => {
    const step = e.shiftKey ? 2 : 0.5;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      const n = { ...el, x: el.x + moves[e.key][0], y: el.y + moves[e.key][1] };
      if (isInsideArea(n, area)) onChange(n);
      else onReject(t('Can’t move outside the print area.'));
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onDelete(el.id);
    } else if (e.key === 'Escape') {
      onSelect(null);
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-[560px] select-none" style={{ aspectRatio: `${VW} / ${VH}` }} onPointerDown={() => onSelect(null)}>
      <GarmentView
        category={category}
        colourHex={colourHex}
        side={side}
        printArea={area}
        showPrintArea
        title={t('{name} in {colour}, {side} — print area has a dashed outline', { name: garmentName, colour: colourName, side: t(side === 'front' ? 'Front' : 'Back').toLowerCase() })}
        className="absolute inset-0 h-full w-full"
      />
      <div
        ref={areaRef}
        className={`absolute ${draftInvalid ? 'outline outline-2 outline-error' : ''}`}
        style={{ left: `${((area.x + PAD) / VW) * 100}%`, top: `${((area.y + PAD) / VH) * 100}%`, width: `${(area.w / VW) * 100}%`, height: `${(area.h / VH) * 100}%` }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="group"
        aria-label={t('Print area: {w} × {h} cm', { w: area.widthCm, h: area.heightCm })}
      >
        {visible.map((el) => {
          const selected = el.id === selectedId;
          const isDraft = draft?.id === el.id;
          return (
            <div
              key={el.id}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${el.type === 'text' ? t('Text “{text}”', { text: el.text ?? '' }) : el.type === 'patch' ? t('Patch {name}', { name: t(el.name ?? '') }) : t('Image {name}', { name: el.name ?? '' })}. ${t('Use the arrow keys to move, Delete to remove.')}`}
              onFocus={() => onSelect(el.id)}
              onKeyDown={(e) => onKeyDown(e, el)}
              onPointerDown={(e) => {
                onSelect(el.id);
                const p = toCm(e.clientX, e.clientY);
                begin(e, { kind: 'move', id: el.id, startX: p.x, startY: p.y, orig: el });
              }}
              className={`absolute flex touch-none items-center justify-center ${selected ? 'outline outline-1 outline-offset-2' : 'hover:outline hover:outline-1 hover:outline-dashed'} ${
                isDraft && draftInvalid ? 'outline-error' : 'outline-primary'
              } cursor-move focus-visible:outline-2`}
              style={{
                left: (el.x - el.w / 2) * pxPerCm,
                top: (el.y - el.h / 2) * pxPerCm,
                width: el.w * pxPerCm,
                height: el.h * pxPerCm,
                transform: `rotate(${el.rotation}deg)`,
              }}
            >
              {el.type === 'text' ? (
                <span
                  className="pointer-events-none whitespace-pre text-center"
                  style={{ fontFamily: fontCss(el.font), fontWeight: 600, color: el.color, fontSize: (el.sizePt ?? 12) * 0.035278 * pxPerCm, lineHeight: 1.2 }}
                >
                  {el.text}
                </span>
              ) : (
                <img src={el.src} alt="" draggable={false} className="pointer-events-none h-full w-full" />
              )}
              {selected && (
                <>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    title={t('Rotate (hold Shift for 15° steps)')}
                    onPointerDown={(e) => {
                      onSelect(el.id);
                      begin(e, { kind: 'rotate', id: el.id, cx: el.x, cy: el.y, orig: el });
                    }}
                    className="absolute -top-8 left-1/2 flex h-6 w-6 -translate-x-1/2 cursor-grab touch-none items-center justify-center border border-primary bg-surface-container-lowest"
                  >
                    <RotateCw size={12} />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    title={t('Resize')}
                    onPointerDown={(e) => {
                      onSelect(el.id);
                      const p = toCm(e.clientX, e.clientY);
                      begin(e, { kind: 'resize', id: el.id, cx: el.x, cy: el.y, startDist: Math.hypot(p.x - el.x, p.y - el.y), orig: el });
                    }}
                    className="absolute -bottom-3 -right-3 flex h-6 w-6 cursor-nwse-resize touch-none items-center justify-center border border-primary bg-primary text-on-primary"
                  >
                    <Maximize2 size={11} />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
