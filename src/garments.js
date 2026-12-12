// Garment templates, colours, printable-area geometry and the SVG renderer shared by the
// catalogue, design tool (UC-03), 3D preview (UC-04) and live try-on (UC-05).
import { esc } from './core/util.js';

export const VIEWBOX = { w: 400, h: 500 };
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
/** Relative overlay scale used by the try-on when the customer switches size (FR-42). */
export const SIZE_SCALE = { XS: 0.88, S: 0.94, M: 1, L: 1.06, XL: 1.12, XXL: 1.18 };

export const COLOURS = [
  { id: 'black', name: 'Black', hex: '#161616' },
  { id: 'white', name: 'White', hex: '#f5f4f0' },
  { id: 'grey', name: 'Heather Grey', hex: '#a3a3a1' },
  { id: 'navy', name: 'Navy', hex: '#1f2a44' },
  { id: 'beige', name: 'Sand', hex: '#d9ccb4' },
  { id: 'olive', name: 'Olive', hex: '#5d6142' },
  { id: 'burgundy', name: 'Burgundy', hex: '#6a1f2b' },
  { id: 'sky', name: 'Sky', hex: '#a9c3da' },
];
export const colourById = (id) => COLOURS.find((c) => c.id === id) || COLOURS[0];

export const FONTS = [
  { id: 'Inter', label: 'Inter (Sans)', css: 'Inter, Helvetica, Arial, sans-serif' },
  { id: 'Georgia', label: 'Georgia (Serif)', css: 'Georgia, "Times New Roman", serif' },
  { id: 'Courier', label: 'Courier (Mono)', css: '"Courier New", Courier, monospace' },
  { id: 'Impact', label: 'Impact (Display)', css: 'Impact, "Arial Black", sans-serif' },
];
export const fontCss = (id) => (FONTS.find((f) => f.id === id) || FONTS[0]).css;

/** Text size: 1 pt maps to this many viewBox units. */
export const PT_TO_UNITS = 1.5;
export const MIN_PT = 6;
export const MAX_TEXT = 200;

// ---------- Silhouettes (400×500 viewBox) ----------
const T = {
  tshirt: {
    label: 'T-shirt',
    plural: 'T-shirts',
    front: 'M150,48 Q200,92 250,48 L322,70 L384,150 L336,184 L308,156 L310,462 L90,462 L92,156 L64,184 L16,150 L78,70 Z',
    back: 'M150,48 Q200,62 250,48 L322,70 L384,150 L336,184 L308,156 L310,462 L90,462 L92,156 L64,184 L16,150 L78,70 Z',
    side: 'M178,52 L222,52 L236,96 L262,150 L240,166 L238,170 L242,462 L160,462 L164,170 L162,140 Z',
    details: {
      front: '<path d="M150,48 Q200,92 250,48" fill="none" stroke-width="6" class="trim"/><path d="M92,156 L64,184 M308,156 L336,184" class="seam"/>',
      back: '<path d="M150,48 Q200,62 250,48" fill="none" stroke-width="5" class="trim"/>',
      side: '',
    },
    areas: {
      front: { label: 'Front chest', x: 132, y: 128, w: 136, h: 176 },
      back: { label: 'Back', x: 126, y: 104, w: 148, h: 220 },
    },
    track: { text: 'shoulders to hips', top: 0.2, bottom: 0.66, widthFrac: 0.5 },
  },
  hoodie: {
    label: 'Hoodie',
    plural: 'Hoodies',
    front: 'M142,62 L258,62 L330,86 L378,430 L338,442 L310,214 L310,472 L90,472 L90,214 L62,442 L22,430 L70,86 Z',
    back: 'M142,62 L258,62 L330,86 L378,430 L338,442 L310,214 L310,472 L90,472 L90,214 L62,442 L22,430 L70,86 Z',
    side: 'M172,40 Q200,6 232,40 L240,100 L270,420 L236,430 L238,472 L160,472 L162,200 L160,100 Z',
    under: {
      front: '<path d="M138,66 Q136,8 200,6 Q264,8 262,66 Z" class="shade-2"/>',
      back: '',
      side: '',
    },
    details: {
      front:
        '<path d="M156,64 Q200,128 244,64 Q200,96 156,64 Z" class="shade-3"/><path d="M128,338 L272,338 L292,430 L108,430 Z" class="seam" fill="none"/><path d="M188,96 L184,160 M212,96 L216,160" class="seam"/><path d="M90,452 L310,452 M22,430 L62,442 M378,430 L338,442" class="seam"/>',
      back: '<path d="M138,66 Q130,0 200,0 Q270,0 262,66 Q200,92 138,66 Z" class="shade-1"/><path d="M200,4 L200,78" class="seam"/><path d="M90,452 L310,452" class="seam"/>',
      side: '<path d="M176,44 Q200,18 226,44" class="seam"/>',
    },
    areas: {
      front: { label: 'Front chest', x: 132, y: 150, w: 136, h: 170 },
      back: { label: 'Back', x: 120, y: 120, w: 160, h: 240 },
    },
    track: { text: 'shoulders to hips', top: 0.18, bottom: 0.68, widthFrac: 0.56 },
  },
  trousers: {
    label: 'Trousers',
    plural: 'Trousers',
    front: 'M108,38 L292,38 L302,200 L322,482 L214,482 L200,178 L186,482 L78,482 L98,200 Z',
    back: 'M108,38 L292,38 L302,200 L322,482 L214,482 L200,178 L186,482 L78,482 L98,200 Z',
    side: 'M176,38 L230,38 L244,250 L238,482 L172,482 L166,250 Z',
    details: {
      front: '<path d="M108,66 L292,66" class="seam"/><path d="M200,66 L200,150" class="seam"/><path d="M114,70 Q140,108 150,70 M286,70 Q260,108 250,70" class="seam" fill="none"/>',
      back: '<path d="M108,66 L292,66" class="seam"/><path d="M200,40 L200,178" class="seam"/><path d="M124,96 L176,96 L176,128 L124,128 Z M224,96 L276,96 L276,128 L224,128 Z" class="seam" fill="none"/>',
      side: '<path d="M176,66 L230,66 M205,66 L205,482" class="seam"/>',
    },
    areas: {
      front: { label: 'Front left leg', x: 110, y: 186, w: 76, h: 136 },
      back: { label: 'Back right leg', x: 214, y: 150, w: 76, h: 150 },
    },
    track: { text: 'waist to ankles', top: 0.45, bottom: 0.98, widthFrac: 0.42 },
  },
  jumpsuit: {
    label: 'Jumpsuit',
    plural: 'Jumpsuits',
    front: 'M156,40 Q200,72 244,40 L302,60 L346,130 L310,152 L296,132 L298,272 L312,482 L210,482 L200,300 L190,482 L88,482 L102,272 L104,132 L90,152 L54,130 L98,60 Z',
    back: 'M156,40 Q200,52 244,40 L302,60 L346,130 L310,152 L296,132 L298,272 L312,482 L210,482 L200,300 L190,482 L88,482 L102,272 L104,132 L90,152 L54,130 L98,60 Z',
    side: 'M180,44 L222,44 L232,90 L250,140 L234,150 L230,272 L234,482 L170,482 L170,272 L166,140 Z',
    details: {
      front: '<path d="M156,40 Q200,72 244,40" fill="none" stroke-width="5" class="trim"/><path d="M200,62 L200,300" class="seam"/><path d="M102,262 L298,262 L298,276 L102,276 Z" class="shade-2"/>',
      back: '<path d="M156,40 Q200,52 244,40" fill="none" stroke-width="5" class="trim"/><path d="M102,262 L298,262 L298,276 L102,276 Z" class="shade-2"/>',
      side: '<path d="M170,262 L230,262 L230,276 L170,276 Z" class="shade-2"/>',
    },
    areas: {
      front: { label: 'Front chest', x: 210, y: 92, w: 72, h: 100 },
      back: { label: 'Back', x: 130, y: 76, w: 140, h: 168 },
    },
    track: { text: 'shoulders to ankles', top: 0.18, bottom: 0.98, widthFrac: 0.5 },
  },
};
export const TYPES = T;
export const TYPE_IDS = Object.keys(T);

/** Merge admin-editable printable-area settings with template geometry. */
export function printAreas(garment) {
  const tpl = T[garment.type].areas;
  return Object.entries(tpl)
    .filter(([id]) => garment.printAreas?.[id]?.enabled !== false)
    .map(([id, g]) => ({ id, view: id, ...g, wcm: garment.printAreas?.[id]?.wcm ?? 30, hcm: garment.printAreas?.[id]?.hcm ?? 40 }));
}
export const areaById = (garment, id) => printAreas(garment).find((a) => a.id === id);

// ---------- Colour helpers ----------
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

// ---------- Element geometry ----------
let measureCtx;
export function textBox(el) {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  const px = el.size * PT_TO_UNITS;
  measureCtx.font = `600 ${px}px ${fontCss(el.font)}`;
  const lines = String(el.text || ' ').split('\n');
  const w = Math.max(...lines.map((l) => measureCtx.measureText(l || ' ').width));
  return { w: Math.max(4, w), h: lines.length * px * 1.15 };
}
export function elSize(el) {
  return el.type === 'text' ? textBox(el) : { w: el.w, h: el.h };
}
/** Rotated corners of an element in viewBox units. */
export function corners(el) {
  const { w, h } = elSize(el);
  const r = ((el.rot || 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => [el.x + x * c - y * s, el.y + x * s + y * c]);
}
/** FR-24: an element is valid only when all four corners are within its printable area. */
export function insideArea(el, area) {
  const eps = 0.5;
  return corners(el).every(([x, y]) => x >= area.x - eps && x <= area.x + area.w + eps && y >= area.y - eps && y <= area.y + area.h + eps);
}
/** FR-32: printed width/height in centimetres. */
export function elementCm(el, area) {
  const { w, h } = elSize(el);
  return { w: (w * area.wcm) / area.w, h: (h * area.hcm) / area.h };
}

// ---------- Rendering ----------
let gid = 0;
export function elementSVG(el, selected = false) {
  const { w, h } = elSize(el);
  let inner = '';
  if (el.type === 'text') {
    const px = el.size * PT_TO_UNITS;
    const lines = String(el.text || '').split('\n');
    const total = lines.length * px * 1.15;
    inner = `<text text-anchor="middle" font-family='${esc(fontCss(el.font))}' font-weight="600" font-size="${px}" fill="${esc(el.color)}">${lines
      .map((l, i) => `<tspan x="0" y="${-total / 2 + px * 0.92 + i * px * 1.15}">${esc(l) || ' '}</tspan>`)
      .join('')}</text>`;
  } else {
    inner = `<image href="${esc(el.src)}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  }
  const hit = `<rect class="el-hit" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="transparent"/>`;
  const sel = selected
    ? `<rect class="sel-box" x="${-w / 2 - 3}" y="${-h / 2 - 3}" width="${w + 6}" height="${h + 6}"/>
       <line class="sel-line" x1="0" y1="${-h / 2 - 3}" x2="0" y2="${-h / 2 - 22}"/>
       <circle class="handle rot-handle" data-handle="rotate" cx="0" cy="${-h / 2 - 26}" r="7"/>
       <rect class="handle size-handle" data-handle="resize" x="${w / 2 - 4}" y="${h / 2 - 4}" width="14" height="14"/>`
    : '';
  return `<g class="el" data-id="${el.id}" transform="translate(${el.x.toFixed(2)} ${el.y.toFixed(2)}) rotate(${(el.rot || 0).toFixed(2)})">${inner}${hit}${sel}</g>`;
}

/**
 * Render a garment view as an SVG string.
 * @param {object} o
 * @param {object} o.garment  garment record ({type, printAreas})
 * @param {string} o.color    colour id
 * @param {'front'|'back'|'side'} o.view
 * @param {object[]} [o.elements] design elements
 * @param {boolean} [o.showAreas] outline printable areas (design tool)
 * @param {string} [o.activeArea]
 * @param {string} [o.selectedId]
 * @param {boolean} [o.mirror] mirror horizontally (right side view)
 * @param {string} [o.cls]
 */
export function garmentSVG({ garment, color, view = 'front', elements = [], showAreas = false, activeArea, selectedId, mirror = false, cls = '', label }) {
  const t = T[garment.type] || T.tshirt;
  const hex = colourById(color).hex;
  const dark = luminance(hex) < 0.35;
  const id = `g${++gid}`;
  const path = t[view];
  const stroke = dark ? shade(hex, 0.14) : shade(hex, -0.22);
  const seam = dark ? shade(hex, 0.2) : shade(hex, -0.3);
  const areas = view === 'side' ? [] : printAreas(garment).filter((a) => a.view === view);
  const els = view === 'side' ? [] : elements.filter((e) => e.view === view);
  const tf = mirror ? ` transform="translate(${VIEWBOX.w} 0) scale(-1 1)"` : '';
  return `<svg class="garment-svg ${cls}" viewBox="0 0 ${VIEWBOX.w} ${VIEWBOX.h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label || `${t.label} – ${colourById(color).name} – ${view} view`)}">
    <defs>
      <linearGradient id="${id}s" x1="0" x2="1" y1="0" y2="0.2">
        <stop offset="0" stop-color="#000" stop-opacity="${dark ? 0.25 : 0.12}"/>
        <stop offset="0.22" stop-color="#fff" stop-opacity="${dark ? 0.06 : 0.12}"/>
        <stop offset="0.55" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity="${dark ? 0.3 : 0.14}"/>
      </linearGradient>
      <clipPath id="${id}c"><path d="${path}"/></clipPath>
    </defs>
    <g${tf} style="--seam:${seam}">
      ${(t.under?.[view] || '').replaceAll('class="shade-2"', `fill="${shade(hex, dark ? 0.05 : -0.1)}" stroke="${stroke}" stroke-width="1.5"`)}
      <path d="${path}" fill="${hex}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      <g clip-path="url(#${id}c)">
        ${(t.details[view] || '')
          .replaceAll('class="seam"', `fill="none" stroke="${seam}" stroke-width="1.6" stroke-dasharray="4 3"`)
          .replaceAll('class="trim"', `stroke="${stroke}"`)
          .replaceAll('class="shade-1"', `fill="${shade(hex, dark ? 0.06 : -0.06)}" stroke="${stroke}" stroke-width="1.5"`)
          .replaceAll('class="shade-2"', `fill="${shade(hex, dark ? 0.05 : -0.1)}"`)
          .replaceAll('class="shade-3"', `fill="${shade(hex, dark ? -0.08 : -0.28)}"`)}
        <path d="${path}" fill="url(#${id}s)"/>
      </g>
      ${areas
        .map(
          (a) => `<g class="area ${showAreas ? 'area-visible' : ''} ${activeArea === a.id ? 'area-active' : ''}" data-area="${a.id}">
            <rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="${showAreas ? 'rgba(255,255,255,0.04)' : 'none'}" ${showAreas ? `stroke="${dark ? '#ffffff' : '#000000'}" stroke-opacity="${activeArea === a.id ? 0.9 : 0.45}" stroke-dasharray="6 5" stroke-width="1.4"` : ''}/>
            ${showAreas ? `<text x="${a.x + 4}" y="${a.y - 6}" font-size="11" font-family="Inter, sans-serif" letter-spacing="1" fill="${dark ? '#fff' : '#000'}" fill-opacity="0.6">${esc(a.label.toUpperCase())} · ${a.wcm}×${a.hcm} CM</text>` : ''}
          </g>`
        )
        .join('')}
      <g class="els">${els.map((e) => elementSVG(e, e.id === selectedId)).join('')}</g>
    </g>
  </svg>`;
}

/** Product image: admin-uploaded image if any, else the rendered front view. */
export function garmentImage(garment, color, opts = {}) {
  const c = color || garment.colors?.[0] || 'black';
  if (garment.images?.length && !opts.forceRender) {
    return `<img class="garment-photo" src="${esc(garment.images[0])}" alt="${esc(garment.name)}" loading="lazy"/>`;
  }
  return garmentSVG({ garment, color: c, view: opts.view || 'front', elements: opts.elements || [], label: garment.name });
}

export function designThumb(item) {
  return garmentSVG({ garment: item.garmentSnapshot || item, color: item.color, view: 'front', elements: item.design?.elements || [], label: `${item.name} design` });
}

// ---------- Pricing ----------
export const ELEMENT_PRICE = { text: 30000, image: 50000, patch: 40000 };
export const designSurcharge = (elements = []) => elements.reduce((s, e) => s + (ELEMENT_PRICE[e.type] || 0), 0);
