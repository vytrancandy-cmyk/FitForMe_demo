import type { Category, PrintArea, Side } from '../types';

/**
 * Garment silhouettes share one coordinate system (viewBox 0 0 100 120) so the
 * same outline drives the 2D product renders, the customisation canvas, the 3D
 * model (extruded outline) and the camera try-on overlay.
 */
export type Point = [number, number];

export const VIEWBOX = { w: 100, h: 120 };

export const SILHOUETTES: Record<Category, Point[]> = {
  tshirt: [
    [38, 8], [42, 11.5], [46, 13.4], [50, 14], [54, 13.4], [58, 11.5], [62, 8],
    [76, 12], [86, 20], [95, 32], [85, 42], [77, 35], [78, 112], [22, 112], [23, 35],
    [15, 42], [5, 32], [14, 20], [24, 12],
  ],
  hoodie: [
    [36, 11], [37, 5], [41, 1.6], [46, 0.3], [50, 0], [54, 0.3], [59, 1.6], [63, 5], [64, 11],
    [78, 15], [86, 26], [92, 60], [96, 92], [86, 95], [78, 62], [76, 44], [78, 110],
    [22, 110], [24, 44], [22, 62], [14, 95], [4, 92], [8, 60], [14, 26], [22, 15],
  ],
  trousers: [
    [23, 3], [77, 3], [79, 30], [81, 70], [80, 117], [57, 117], [54, 70], [50, 40],
    [46, 70], [43, 117], [20, 117], [19, 70], [21, 30],
  ],
  jumpsuit: [
    [40, 6], [44, 9.6], [50, 11], [56, 9.6], [60, 6], [74, 9], [84, 18], [91, 27], [82, 35],
    [75, 28], [75, 56], [78, 88], [78, 118], [56, 118], [52, 74], [50, 68], [48, 74], [44, 118],
    [22, 118], [22, 88], [25, 56], [25, 28], [18, 35], [9, 27], [16, 18], [26, 9],
  ],
};

/** Decorative seam / detail lines drawn on top of the silhouette (per side). */
export const DETAILS: Record<Category, Record<Side, string>> = {
  tshirt: {
    front: 'M38 8 Q50 18 62 8 M24 12 L23 35 M76 12 L77 35',
    back: 'M38 8 Q50 11 62 8 M24 12 L23 35 M76 12 L77 35',
  },
  hoodie: {
    front:
      'M36 11 Q50 22 64 11 M44 17 L44 28 M56 17 L56 28 M30 74 L70 74 L66 96 L34 96 Z M22 104 L78 104 M24 44 L22 15 M76 44 L78 15',
    back: 'M36 11 Q50 14 64 11 M22 104 L78 104 M24 44 L22 15 M76 44 L78 15',
  },
  trousers: {
    front: 'M23 9 L77 9 M50 9 L50 30 M28 9 Q31 20 24 24 M72 9 Q69 20 76 24 M33 40 L33 112 M67 40 L67 112',
    back: 'M23 9 L77 9 M50 9 L50 40 M28 16 L42 16 L42 26 L28 26 Z M58 16 L72 16 L72 26 L58 26 Z',
  },
  jumpsuit: {
    front: 'M40 6 Q50 16 60 6 M50 11 L50 60 M25 56 L75 56 M28 30 L40 30 L40 38 L28 38 Z M25 28 L26 9 M75 28 L74 9',
    back: 'M40 6 Q50 9 60 6 M25 56 L75 56 M25 28 L26 9 M75 28 L74 9',
  },
};

/** Default printable areas (silhouette units + real size in cm). */
export const DEFAULT_PRINT_AREAS: Record<Category, Record<Side, PrintArea>> = {
  tshirt: {
    front: { x: 32, y: 24, w: 36, h: 46, widthCm: 28, heightCm: 36 },
    back: { x: 30, y: 20, w: 40, h: 52, widthCm: 31, heightCm: 40 },
  },
  hoodie: {
    front: { x: 33, y: 28, w: 34, h: 40, widthCm: 30, heightCm: 35 },
    back: { x: 30, y: 24, w: 40, h: 52, widthCm: 34, heightCm: 44 },
  },
  trousers: {
    front: { x: 23, y: 44, w: 20, h: 34, widthCm: 14, heightCm: 24 },
    back: { x: 57, y: 36, w: 20, h: 30, widthCm: 14, heightCm: 21 },
  },
  jumpsuit: {
    front: { x: 54, y: 18, w: 18, h: 22, widthCm: 14, heightCm: 17 },
    back: { x: 30, y: 16, w: 40, h: 34, widthCm: 30, heightCm: 25 },
  },
};

export const CATEGORY_LABEL: Record<Category, string> = {
  tshirt: 'T-shirt',
  hoodie: 'Hoodie',
  trousers: 'Trousers',
  jumpsuit: 'Jumpsuit',
};

export const SIDE_LABEL: Record<Side, string> = { front: 'Front', back: 'Back' };

/** Body areas the try-on asks the customer to keep in view (FR-39). */
export const BODY_AREA_HINT: Record<Category, string> = {
  tshirt: 'shoulders to hips',
  hoodie: 'shoulders to hips',
  trousers: 'waist to ankles',
  jumpsuit: 'shoulders to ankles',
};

export function pointsToPath(points: Point[]): string {
  return 'M' + points.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';
}
