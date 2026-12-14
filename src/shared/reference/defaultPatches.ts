import type { Patch } from '../types';

const svg = (body: string, w = 100, h = 100) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">${body}</svg>`);

/** The starting patch library (FR-22). Seeds the server's catalogue; the home page also uses the artwork. */
export function buildSeedPatches(): Patch[] {
  return [
    {
      id: 'p01',
      name: 'Monogram badge',
      image: svg(
        '<circle cx="50" cy="50" r="47" fill="#111"/><circle cx="50" cy="50" r="40" fill="none" stroke="#f2f0eb" stroke-width="2" stroke-dasharray="3 3"/><text x="50" y="62" font-family="Georgia,serif" font-size="34" font-weight="700" fill="#f2f0eb" text-anchor="middle">FF</text>',
      ),
      widthCm: 8,
      heightCm: 8,
      price: 50000,
    },
    {
      id: 'p02',
      name: 'Line grid',
      image: svg(
        '<rect x="2" y="2" width="246" height="96" fill="#f2f0eb" stroke="#111" stroke-width="4"/><g stroke="#111" stroke-width="2">' +
          Array.from({ length: 11 }, (_, i) => `<line x1="${22 + i * 20}" y1="10" x2="${22 + i * 20}" y2="90"/>`).join('') +
          '</g><rect x="12" y="38" width="226" height="24" fill="#111"/><text x="125" y="56" font-family="Arial,sans-serif" font-size="16" font-weight="700" fill="#f2f0eb" text-anchor="middle" letter-spacing="4">STUDIO</text>',
        250,
        100,
      ),
      widthCm: 10,
      heightCm: 4,
      price: 60000,
    },
    {
      id: 'p03',
      name: 'Embroidered star',
      image: svg(
        '<polygon points="50,4 61,37 96,37 68,58 79,92 50,71 21,92 32,58 4,37 39,37" fill="#c8102e" stroke="#7a0a1c" stroke-width="3"/><polygon points="50,18 58,40 82,40 63,54 70,78 50,64 30,78 37,54 18,40 42,40" fill="#f2c230"/>',
      ),
      widthCm: 6,
      heightCm: 6,
      price: 40000,
    },
    {
      id: 'p04',
      name: 'Lightning bolt',
      image: svg(
        '<rect x="3" y="3" width="94" height="94" rx="18" fill="#1f2a44"/><polygon points="58,10 26,56 47,56 40,90 74,42 52,42" fill="#f2c230"/>',
      ),
      widthCm: 6,
      heightCm: 6,
      price: 40000,
    },
    {
      id: 'p05',
      name: 'Saigon label',
      image: svg(
        '<rect x="3" y="3" width="194" height="74" fill="#f2f0eb" stroke="#111" stroke-width="5"/><text x="100" y="40" font-family="Arial,sans-serif" font-size="22" font-weight="800" fill="#111" text-anchor="middle" letter-spacing="3">SAIGON</text><text x="100" y="64" font-family="Arial,sans-serif" font-size="12" fill="#111" text-anchor="middle" letter-spacing="5">EST. 2026</text>',
        200,
        80,
      ),
      widthCm: 10,
      heightCm: 4,
      price: 55000,
    },
    {
      id: 'p06',
      name: 'Lotus',
      image: svg(
        '<circle cx="50" cy="50" r="47" fill="#f7e1e6" stroke="#b03a5b" stroke-width="3"/><g fill="#d7577a" stroke="#8c2340" stroke-width="1.5"><path d="M50 22 C60 36 60 56 50 70 C40 56 40 36 50 22Z"/><path d="M28 38 C42 42 50 56 50 70 C36 66 28 52 28 38Z"/><path d="M72 38 C58 42 50 56 50 70 C64 66 72 52 72 38Z"/></g><path d="M24 74 Q50 84 76 74" stroke="#3d7a4a" stroke-width="4" fill="none"/>',
      ),
      widthCm: 7,
      heightCm: 7,
      price: 50000,
    },
  ];
}
