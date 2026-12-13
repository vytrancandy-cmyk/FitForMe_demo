import type { Category, Size } from '../types';

/**
 * Garment measurements in cm, per category. Widths are measured across the garment laid flat.
 * Labels are English keys, translated at display with t().
 */
export interface SizeChart {
  columns: string[];
  rows: Record<Size, number[]>;
}

export const SIZE_CHART: Record<Category, SizeChart> = {
  tshirt: {
    columns: ['Chest width', 'Body length', 'Shoulder width', 'Sleeve length'],
    rows: {
      XS: [48, 66, 44, 19],
      S: [51, 68, 46, 20],
      M: [54, 70, 48, 21],
      L: [57, 72, 50, 22],
      XL: [60, 74, 52, 23],
      XXL: [63, 76, 54, 24],
    },
  },
  hoodie: {
    columns: ['Chest width', 'Body length', 'Shoulder width', 'Sleeve length'],
    rows: {
      XS: [52, 64, 48, 60],
      S: [55, 66, 50, 61],
      M: [58, 68, 52, 62],
      L: [61, 70, 54, 63],
      XL: [64, 72, 56, 64],
      XXL: [67, 74, 58, 65],
    },
  },
  trousers: {
    columns: ['Waist width', 'Hip width', 'Inseam', 'Trouser length'],
    rows: {
      XS: [35, 47, 74, 98],
      S: [37, 49, 75, 100],
      M: [39, 51, 76, 102],
      L: [41, 53, 77, 104],
      XL: [43, 55, 78, 106],
      XXL: [45, 57, 79, 108],
    },
  },
  jumpsuit: {
    columns: ['Chest width', 'Waist width', 'Hip width', 'Total length'],
    rows: {
      XS: [46, 38, 49, 140],
      S: [48, 40, 51, 143],
      M: [50, 42, 53, 146],
      L: [52, 44, 55, 149],
      XL: [54, 46, 57, 152],
      XXL: [56, 48, 59, 155],
    },
  },
};
