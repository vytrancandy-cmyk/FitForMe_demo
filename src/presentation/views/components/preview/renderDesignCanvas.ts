import type { Category, DesignElement, PrintArea, Side } from '../../../../shared/types';
import { DETAILS, SILHOUETTES, VIEWBOX } from '../../../../shared/reference/silhouettes';
import { PT_TO_CM, fontCss, loadImage, luminance, shade } from '../../../utils/design';

/** Draws one side of the garment (flat colour + seams + design) onto a canvas used as the 3D texture. */
export async function renderDesignCanvas(category: Category, colourHex: string, side: Side, elements: DesignElement[], area: PrintArea, px = 1024): Promise<HTMLCanvasElement> {
  const s = px / VIEWBOX.w;
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.round(VIEWBOX.h * s);
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.scale(s, s);
  if (side === 'back') {
    ctx.translate(VIEWBOX.w, 0);
    ctx.scale(-1, 1);
  }
  const pts = SILHOUETTES[category];
  const outline = new Path2D();
  pts.forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)));
  outline.closePath();
  ctx.fillStyle = colourHex;
  ctx.fill(outline);
  const dark = luminance(colourHex) < 0.35;
  ctx.strokeStyle = dark ? shade(colourHex, 0.12) : shade(colourHex, -0.18);
  ctx.lineWidth = 0.5;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(DETAILS[category][side]));
  ctx.restore();

  // design elements (display coordinates)
  ctx.save();
  ctx.scale(s, s);
  ctx.translate(area.x, area.y);
  const unit = area.w / area.widthCm;
  for (const el of elements.filter((e) => e.side === side)) {
    ctx.save();
    ctx.translate(el.x * unit, el.y * unit);
    ctx.rotate((el.rotation * Math.PI) / 180);
    if (el.type === 'text') {
      const sizeU = (el.sizePt ?? 12) * PT_TO_CM * unit;
      ctx.font = `600 ${sizeU}px ${fontCss(el.font)}`;
      ctx.fillStyle = el.color ?? '#000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = (el.text ?? '').split('\n');
      lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * sizeU * 1.2));
    } else if (el.src) {
      try {
        const img = await loadImage(el.src);
        ctx.drawImage(img, (-el.w / 2) * unit, (-el.h / 2) * unit, el.w * unit, el.h * unit);
      } catch {
        /* skip broken image */
      }
    }
    ctx.restore();
  }
  ctx.restore();
  return c;
}
