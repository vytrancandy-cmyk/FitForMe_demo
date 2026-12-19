/** Colours and sizes the store offers. Shared by the server's seed data and the browser's filters and forms. */
import type { GarmentColour, Size } from '../types';

export const COLOURS: Record<string, GarmentColour> = {
  chalk: { id: 'chalk', name: 'Chalk white', hex: '#F2F0EB' },
  black: { id: 'black', name: 'Studio black', hex: '#1B1B1B' },
  slate: { id: 'slate', name: 'Slate grey', hex: '#6B7075' },
  ash: { id: 'ash', name: 'Ash grey', hex: '#B9B9B6' },
  charcoal: { id: 'charcoal', name: 'Charcoal', hex: '#3A3B3C' },
  navy: { id: 'navy', name: 'Navy blue', hex: '#1F2A44' },
  olive: { id: 'olive', name: 'Olive green', hex: '#5B5E3C' },
  sand: { id: 'sand', name: 'Sand beige', hex: '#D8CBB0' },
};

export const ALL_SIZES: Size[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
