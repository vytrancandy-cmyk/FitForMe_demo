import type { DesignElement, PrintArea } from '../../shared/types';

export const PT_TO_CM = 0.035278;
export const MIN_TEXT_PT = 6; // FR-20
export const MAX_TEXT_PT = 96;
export const MAX_TEXT_CHARS = 200; // FR-20

export const FONTS: { id: string; label: string; css: string }[] = [
  { id: 'Inter', label: 'Inter (Sans)', css: "'Inter', Arial, sans-serif" },
  { id: 'Georgia', label: 'Georgia (Serif)', css: "Georgia, 'Times New Roman', serif" },
  { id: 'Courier', label: 'Courier (Mono)', css: "'Courier New', Courier, monospace" },
  { id: 'Impact', label: 'Impact (Bold)', css: "Impact, 'Arial Black', sans-serif" },
];

export const INK_COLOURS: { hex: string; name: string }[] = [
  { hex: '#000000', name: 'Black ink' },
  { hex: '#FFFFFF', name: 'White ink' },
  { hex: '#5E5E5E', name: 'Grey ink' },
  { hex: '#B3261E', name: 'Red ink' },
  { hex: '#1F3A93', name: 'Blue ink' },
  { hex: '#C9A227', name: 'Gold ink' },
];

export function fontCss(id?: string) {
  return (FONTS.find((f) => f.id === id) ?? FONTS[0]).css;
}

let ctx: CanvasRenderingContext2D | null = null;

/** Printed size (cm) of a text block at a given point size. */
export function measureText(text: string, fontId: string | undefined, sizePt: number): { w: number; h: number } {
  ctx = ctx ?? document.createElement('canvas').getContext('2d');
  const lines = (text || ' ').split('\n');
  const px = 100; // measure at 100px then scale
  let max = 0;
  if (ctx) {
    ctx.font = `600 ${px}px ${fontCss(fontId)}`;
    for (const l of lines) max = Math.max(max, ctx.measureText(l || ' ').width);
  } else {
    max = Math.max(...lines.map((l) => l.length)) * px * 0.6;
  }
  const sizeCm = sizePt * PT_TO_CM;
  return { w: Math.max(0.5, (max / px) * sizeCm), h: lines.length * sizeCm * 1.2 };
}

/** Half extents of the element's rotated bounding box. */
export function rotatedHalfExtents(el: Pick<DesignElement, 'w' | 'h' | 'rotation'>) {
  const r = (el.rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return { hx: (el.w * c + el.h * s) / 2, hy: (el.w * s + el.h * c) / 2 };
}

/** True when the whole element lies inside the printable area (FR-24). */
export function isInsideArea(el: Pick<DesignElement, 'x' | 'y' | 'w' | 'h' | 'rotation'>, area: PrintArea, tolerance = 0.01): boolean {
  const { hx, hy } = rotatedHalfExtents(el);
  return el.x - hx >= -tolerance && el.y - hy >= -tolerance && el.x + hx <= area.widthCm + tolerance && el.y + hy <= area.heightCm + tolerance;
}

/** Scale (w,h) down so it fits the area, preserving aspect ratio. */
export function fitSize(w: number, h: number, area: PrintArea, maxFraction = 0.6) {
  const k = Math.min(1, (area.widthCm * maxFraction) / w, (area.heightCm * maxFraction) / h);
  return { w: w * k, h: h * k };
}

export function luminance(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function shade(hex: string, amount: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount * 255)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/** Read a File as a data URL, downscaled so the session/cart demo storage stays small. */
export function fileToDataUrl(file: File, maxPx = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read-failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode-failed'));
      img.onload = () => {
        const k = Math.min(1, maxPx / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.88));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
