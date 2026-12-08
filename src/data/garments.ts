import type { Category, Garment, GarmentColour, Size } from '../types';
import { DEFAULT_PRINT_AREAS } from './silhouettes';

export const COLOURS: Record<string, GarmentColour> = {
  chalk: { id: 'chalk', name: 'Chalk white', hex: '#F2F0EB' },
  black: { id: 'black', name: 'Studio black', hex: '#1B1B1B' },
  slate: { id: 'slate', name: 'Slate grey', hex: '#6B7075' },
  ash: { id: 'ash', name: 'Ash grey', hex: '#B9B9B6' },
  charcoal: { id: 'charcoal', name: 'Charcoal', hex: '#3A3B3C' },
  navy: { id: 'navy', name: 'Xanh navy', hex: '#1F2A44' },
  olive: { id: 'olive', name: 'Olive green', hex: '#5B5E3C' },
  sand: { id: 'sand', name: 'Sand beige', hex: '#D8CBB0' },
};

export const ALL_SIZES: Size[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

/** Deterministic pseudo-random so the seed catalogue is stable between reloads. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

interface SeedSpec {
  name: string;
  category: Category;
  description: string;
  material: string;
  price: number;
  colours: string[];
  sizes: Size[];
  stockMode?: 'normal' | 'low' | 'none';
  active?: boolean;
}

const SPECS: SeedSpec[] = [
  { name: 'Heavyweight Boxy T-shirt', category: 'tshirt', price: 390000, material: 'Combed organic cotton 300gsm', description: 'Boxy-fit tee with dropped shoulders and a reinforced collar. Calibrated chest and back print areas.', colours: ['chalk', 'black', 'slate'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { name: 'Architect Crew-neck T-shirt', category: 'tshirt', price: 320000, material: 'Cotton jersey 240gsm', description: 'Structured crew-neck tee with minimal seams, ideal for text and logos.', colours: ['chalk', 'black', 'ash', 'navy'], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { name: 'Studio Oversized T-shirt', category: 'tshirt', price: 360000, material: 'Cotton 280gsm', description: 'Roomy oversized tee with elbow-length sleeves and a wide back print area for large artwork.', colours: ['black', 'sand', 'olive'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Ribbed Long-sleeve T-shirt', category: 'tshirt', price: 420000, material: 'Ribbed cotton 260gsm', description: 'Lightly stretchy rib knit with a close fit and a smooth surface for crisp prints.', colours: ['chalk', 'charcoal'], sizes: ['XS', 'S', 'M', 'L'], stockMode: 'low' },
  { name: 'Classic Raglan T-shirt', category: 'tshirt', price: 350000, material: 'Cotton blend 220gsm', description: 'Subtly contrasting raglan sleeves inspired by vintage sportswear.', colours: ['chalk', 'navy', 'ash'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Minimal Crop T-shirt', category: 'tshirt', price: 300000, material: 'Cotton 200gsm', description: 'Short cropped cut with a narrow crew neck, made for streetwear.', colours: ['chalk', 'black', 'sand'], sizes: ['XS', 'S', 'M', 'L'] },
  { name: 'Chest Pocket T-shirt', category: 'tshirt', price: 340000, material: 'Cotton 250gsm', description: 'Tee with a flush-sewn chest pocket and a wide back print area.', colours: ['slate', 'olive', 'black'], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { name: 'Washed Heavyweight T-shirt', category: 'tshirt', price: 450000, material: 'Washed cotton 320gsm', description: 'Softly faded wash effect on a thick, structured fabric.', colours: ['charcoal', 'sand'], sizes: ['M', 'L', 'XL'], stockMode: 'none' },
  { name: 'Studio Fleece Hoodie', category: 'hoodie', price: 790000, material: 'Brushed French terry 480gsm', description: 'Heavy fleece hoodie with a double-layer hood and kangaroo pocket. Large chest and back print areas.', colours: ['black', 'ash', 'chalk'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Loopback Zip Hoodie', category: 'hoodie', price: 850000, material: 'Loopback fleece 420gsm', description: 'Full-zip hoodie with thick cuffs and hem and a full-width back print area.', colours: ['charcoal', 'navy'], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { name: 'Oversized Double-hood Hoodie', category: 'hoodie', price: 890000, material: 'Cotton fleece 500gsm', description: 'Relaxed oversized fit with a structured double hood, great for large back designs.', colours: ['sand', 'black', 'olive'], sizes: ['M', 'L', 'XL'] },
  { name: 'Lightweight Crop Hoodie', category: 'hoodie', price: 650000, material: 'Light fleece 320gsm', description: 'Cropped hoodie in a light fleece for in-between weather.', colours: ['chalk', 'ash'], sizes: ['XS', 'S', 'M', 'L'], stockMode: 'low' },
  { name: 'Winter Fleece Hoodie', category: 'hoodie', price: 920000, material: 'Sherpa-lined fleece 520gsm', description: 'Soft, warm lining with sturdy seams and a wide chest print area.', colours: ['black', 'charcoal', 'navy'], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { name: 'Everyday Basic Hoodie', category: 'hoodie', price: 590000, material: 'Cotton fleece 360gsm', description: 'An easy-to-style basic hoodie, a great choice for your first design.', colours: ['ash', 'black', 'chalk', 'slate'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { name: 'Tailored Carpenter Trousers', category: 'trousers', price: 890000, material: 'Khaki twill 340gsm', description: 'Structured carpenter trousers with utility pockets, a front-thigh print area and back pockets.', colours: ['charcoal', 'slate'], sizes: ['S', 'M', 'L', 'XL'], stockMode: 'low' },
  { name: 'Fleece Joggers', category: 'trousers', price: 550000, material: 'Cotton fleece 340gsm', description: 'Cuffed joggers with an elastic drawstring waist, comfortable every day.', colours: ['black', 'ash', 'navy'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { name: 'Wide-leg Khaki Trousers', category: 'trousers', price: 750000, material: 'Cotton khaki 300gsm', description: 'Straight wide legs with front pleats in a clean, minimal style.', colours: ['sand', 'black', 'olive'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Utility Cargo Trousers', category: 'trousers', price: 820000, material: 'Ripstop canvas 280gsm', description: 'Multi-pocket cargo trousers in durable ripstop fabric.', colours: ['olive', 'black', 'slate'], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { name: 'Straight-leg Track Pants', category: 'trousers', price: 520000, material: 'Poly-cotton 260gsm', description: 'Straight-leg track pants with customisable side stripes.', colours: ['black', 'navy'], sizes: ['S', 'M', 'L'], stockMode: 'none' },
  { name: 'Linen Trousers', category: 'trousers', price: 690000, material: 'Linen-cotton blend 220gsm', description: 'Light, breathable linen trousers with a flat waistband, made for tropical weather.', colours: ['sand', 'chalk'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Utility Canvas Jumpsuit', category: 'jumpsuit', price: 1190000, material: 'Cotton canvas 340gsm', description: 'Multi-pocket workwear jumpsuit with a front zip and chest and back print areas.', colours: ['olive', 'black', 'sand'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Workman Denim Jumpsuit', category: 'jumpsuit', price: 1290000, material: 'Denim 12oz', description: 'Tough, heavy denim with contrast stitching, inspired by vintage workwear.', colours: ['navy', 'charcoal'], sizes: ['S', 'M', 'L', 'XL'] },
  { name: 'Summer Linen Jumpsuit', category: 'jumpsuit', price: 990000, material: 'Linen 200gsm', description: 'Short-sleeve linen jumpsuit with a light cinched waist, cool and breezy.', colours: ['sand', 'chalk', 'ash'], sizes: ['XS', 'S', 'M', 'L'] },
  { name: 'Minimal Collared Jumpsuit', category: 'jumpsuit', price: 1090000, material: 'Cotton twill 280gsm', description: 'Turn-down collar, concealed zip and a clean cut.', colours: ['black', 'slate'], sizes: ['S', 'M', 'L', 'XL'], active: false },
];

export function buildSeedGarments(): Garment[] {
  const rand = seeded(42);
  const base = Date.UTC(2026, 10, 1, 3, 0, 0);
  return SPECS.map((spec, i) => {
    const stock: Garment['stock'] = {};
    for (const c of spec.colours) {
      stock[c] = {};
      spec.sizes.forEach((s, si) => {
        let qty: number;
        if (spec.stockMode === 'none') qty = 0;
        else if (spec.stockMode === 'low') qty = Math.floor(rand() * 4); // 0-3
        else qty = Math.floor(rand() * 30) + 2;
        // make a few combinations unavailable to demonstrate "Out of stock"
        if (spec.stockMode !== 'none' && (i + si) % 7 === 4) qty = 0;
        stock[c]![s] = qty;
      });
    }
    return {
      id: `g${String(i + 1).padStart(3, '0')}`,
      name: spec.name,
      category: spec.category,
      description: spec.description,
      material: spec.material,
      price: spec.price,
      colours: spec.colours.map((c) => COLOURS[c]),
      sizes: spec.sizes,
      stock,
      printAreas: structuredClone(DEFAULT_PRINT_AREAS[spec.category]),
      images: [],
      modelFile: `${spec.category}_base_v2.glb`,
      active: spec.active ?? true,
      createdAt: new Date(base + i * 36 * 3600 * 1000).toISOString(),
    };
  });
}
