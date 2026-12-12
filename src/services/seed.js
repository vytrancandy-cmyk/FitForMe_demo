// Demo seed data. Accounts listed here are test accounts for this local prototype only.
import { TYPES } from '../garments.js';

export const DEMO_ACCOUNTS = [
  { role: 'admin', name: 'Store Admin', email: 'admin@fitforme.vn', password: 'Admin1234', verified: true },
  { role: 'customer', name: 'Nguyen Minh An', email: 'an@fitforme.vn', password: 'Customer1', verified: true },
  { role: 'customer', name: 'Tran Gia Binh', email: 'binh@fitforme.vn', password: 'Customer1', verified: false },
];

const MODEL = { tshirt: 'tee_base_v2.glb', hoodie: 'hoodie_base_v1.glb', trousers: 'trousers_base_v1.glb', jumpsuit: 'jumpsuit_base_v1.glb' };
const AREAS = {
  tshirt: { front: { enabled: true, wcm: 28, hcm: 36 }, back: { enabled: true, wcm: 32, hcm: 46 } },
  hoodie: { front: { enabled: true, wcm: 28, hcm: 34 }, back: { enabled: true, wcm: 34, hcm: 50 } },
  trousers: { front: { enabled: true, wcm: 12, hcm: 22 }, back: { enabled: true, wcm: 12, hcm: 24 } },
  jumpsuit: { front: { enabled: true, wcm: 12, hcm: 16 }, back: { enabled: true, wcm: 30, hcm: 36 } },
};

const G = [
  ['tshirt', 'Essential Crew Tee', 219000, ['black', 'white', 'grey', 'navy'], 'A mid-weight 100% combed-cotton tee with a clean crew neck. The everyday canvas for any design.'],
  ['tshirt', 'Heavyweight Boxy Tee', 289000, ['black', 'white', 'beige'], '260 gsm cotton with a dropped shoulder and boxy cut. Holds large prints beautifully.'],
  ['tshirt', 'Oversized Studio Tee', 259000, ['white', 'black', 'olive', 'sky'], 'Relaxed oversized fit, longer body and wide sleeves for a contemporary street silhouette.'],
  ['tshirt', 'Ringer Tee', 199000, ['white', 'navy'], 'Retro ringer with contrast trims. Soft slub cotton.'],
  ['tshirt', 'Pocket Tee', 239000, ['grey', 'black', 'burgundy'], 'Classic fit with a chest pocket seam line. Garment-dyed for a lived-in feel.'],
  ['tshirt', 'Organic Slim Tee', 229000, ['white', 'beige', 'sky', 'black'], 'GOTS-certified organic cotton in a tailored slim fit.'],
  ['tshirt', 'Cropped Tee', 209000, ['black', 'white', 'burgundy'], 'Cropped length with a raw-cut hem. Light and breathable.'],
  ['hoodie', 'Classic Pullover Hoodie', 489000, ['black', 'grey', 'navy', 'white'], 'Brushed-back fleece, kangaroo pocket and a double-lined hood.'],
  ['hoodie', 'Heavyweight Hoodie', 589000, ['black', 'beige', 'olive'], '420 gsm French terry built for big back prints.'],
  ['hoodie', 'Lightweight Summer Hoodie', 449000, ['white', 'sky', 'grey'], 'Breathable loopback cotton for Saigon evenings.'],
  ['hoodie', 'Oversized Studio Hoodie', 549000, ['black', 'burgundy', 'grey'], 'Dropped shoulders and a roomy body; our best-selling base.'],
  ['hoodie', 'Zip Hoodie', 529000, ['navy', 'black'], 'Full-zip silhouette with a clean chest panel for small marks.'],
  ['trousers', 'Wide-Leg Trousers', 459000, ['black', 'beige', 'olive'], 'High-rise wide-leg cut in a soft cotton twill.'],
  ['trousers', 'Straight Chino', 429000, ['beige', 'navy', 'black'], 'A clean straight leg with a mid rise. Print a small mark on the thigh.'],
  ['trousers', 'Utility Cargo Pant', 519000, ['olive', 'black', 'grey'], 'Ripstop cargo trousers with a relaxed taper.'],
  ['trousers', 'Fleece Jogger', 389000, ['grey', 'black', 'navy'], 'Brushed fleece jogger with ribbed cuffs. Pairs with our hoodies.'],
  ['trousers', 'Linen Blend Trousers', 479000, ['white', 'beige'], 'Airy linen-cotton blend with an elastic back waist.'],
  ['jumpsuit', 'Utility Jumpsuit', 789000, ['olive', 'black', 'beige'], 'Workwear-inspired jumpsuit with a belted waist and chest pocket.'],
  ['jumpsuit', 'Boiler Suit', 849000, ['navy', 'black'], 'Heavy cotton drill boiler suit with a straight leg.'],
  ['jumpsuit', 'Short-Sleeve Jumpsuit', 729000, ['beige', 'sky', 'white'], 'Breezy short-sleeve jumpsuit in washed cotton.'],
  ['jumpsuit', 'Studio Coverall', 819000, ['grey', 'black'], 'Relaxed coverall with a generous back print area.'],
  ['tshirt', 'Long-Line Tee', 249000, ['black', 'white'], 'Extended length body with curved hem. Layers well under hoodies.'],
  ['hoodie', 'Cropped Hoodie', 469000, ['black', 'sky', 'white'], 'Boxy cropped hoodie with raw hem.'],
];

// Deterministic pseudo-random stock so every visitor sees the same demo.
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function buildSeed() {
  const r = rng(42);
  const now = Date.now();
  const garments = [];
  const stock = {};
  G.forEach(([type, name, price, colors, description], i) => {
    const id = `g${String(i + 1).padStart(3, '0')}`;
    const sizes = type === 'jumpsuit' ? ['S', 'M', 'L', 'XL'] : ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    garments.push({
      id,
      name,
      type,
      category: TYPES[type].label,
      description,
      price,
      colors,
      sizes,
      active: true,
      images: [],
      model: MODEL[type],
      printAreas: structuredClone(AREAS[type]),
      createdAt: now - (G.length - i) * 86400000 * 3,
      featured: [0, 1, 7, 8, 12, 17].includes(i),
    });
    sizes.forEach((s) =>
      colors.forEach((c) => {
        let q = Math.floor(r() * 26);
        if (r() < 0.12) q = 0;
        if (name === 'Ringer Tee') q = 0; // fully out of stock (AC-10)
        if (name === 'Essential Crew Tee' && s === 'M' && c === 'navy') q = 3; // "Only 3 available" (AC-41)
        stock[`${id}|${s}|${c}`] = q;
      })
    );
  });
  return { garments, stock, patches: buildPatches() };
}

const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
function buildPatches() {
  const P = [
    ['Star', '<polygon points="50,6 61,38 95,38 67,58 78,92 50,71 22,92 33,58 5,38 39,38" fill="#f2c14e" stroke="#111" stroke-width="4"/>'],
    ['Heart', '<path d="M50,88 C14,62 4,40 16,24 C28,8 46,14 50,30 C54,14 72,8 84,24 C96,40 86,62 50,88 Z" fill="#d6455d" stroke="#111" stroke-width="4"/>'],
    ['Smile', '<circle cx="50" cy="50" r="42" fill="#ffd84d" stroke="#111" stroke-width="4"/><circle cx="36" cy="40" r="5" fill="#111"/><circle cx="64" cy="40" r="5" fill="#111"/><path d="M30,58 Q50,78 70,58" fill="none" stroke="#111" stroke-width="5" stroke-linecap="round"/>'],
    ['Bolt', '<polygon points="56,4 18,56 44,56 36,96 82,40 54,40 64,4" fill="#ffe14d" stroke="#111" stroke-width="4"/>'],
    ['Lotus', '<path d="M50,20 C62,38 62,58 50,74 C38,58 38,38 50,20 Z" fill="#f4a6c0" stroke="#111" stroke-width="3"/><path d="M50,74 C30,70 18,56 16,40 C32,44 44,56 50,74 Z M50,74 C70,70 82,56 84,40 C68,44 56,56 50,74 Z" fill="#ec7fa5" stroke="#111" stroke-width="3"/><path d="M14,80 L86,80" stroke="#111" stroke-width="4"/>'],
    ['Wave', '<rect x="4" y="4" width="92" height="92" fill="#dceaf5" stroke="#111" stroke-width="4"/><path d="M4,62 C20,46 34,46 50,62 C66,78 80,78 96,62 L96,96 L4,96 Z" fill="#2c6fb3" stroke="#111" stroke-width="3"/>'],
    ['Sun', '<circle cx="50" cy="50" r="22" fill="#ff8c32" stroke="#111" stroke-width="4"/>' + Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="8" x2="50" y2="20" stroke="#111" stroke-width="4" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`).join('')],
    ['Peace', '<circle cx="50" cy="50" r="40" fill="#fff" stroke="#111" stroke-width="6"/><path d="M50,10 L50,90 M50,50 L22,78 M50,50 L78,78" stroke="#111" stroke-width="6"/>'],
    ['Eye', '<path d="M6,50 Q50,4 94,50 Q50,96 6,50 Z" fill="#fff" stroke="#111" stroke-width="4"/><circle cx="50" cy="50" r="16" fill="#1f2a44"/><circle cx="56" cy="44" r="5" fill="#fff"/>'],
    ['Pho Bowl', '<path d="M10,46 L90,46 Q86,86 50,88 Q14,86 10,46 Z" fill="#e05a3a" stroke="#111" stroke-width="4"/><path d="M32,40 Q36,20 32,10 M50,40 Q54,22 50,8 M68,40 Q72,20 68,10" fill="none" stroke="#111" stroke-width="3"/><path d="M60,44 L88,14" stroke="#111" stroke-width="4"/>'],
  ];
  return P.map(([name, body], i) => ({ id: `p${String(i + 1).padStart(2, '0')}`, name, src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`) }));
}
