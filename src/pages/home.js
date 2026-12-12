// 3.1 Home – introduce FitForMe and direct visitors to browse or customise.
import { shell } from '../layout.js';
import { esc, fmtVND } from '../core/util.js';
import { arrow, bindHoverPreview } from '../core/ui.js';
import { garmentSVG, garmentImage, TYPES, colourById } from '../garments.js';
import * as api from '../services/backend.js';

const demoEls = (type) => {
  const a = TYPES[type].areas.front;
  return [
    { id: 'h1', type: 'text', view: 'front', areaId: 'front', x: a.x + a.w / 2, y: a.y + a.h * 0.3, rot: -4, text: type === 'trousers' ? 'FFM' : 'WEAR\nYOURS', font: 'Impact', color: '#ffffff', size: type === 'trousers' ? 12 : 22 },
  ];
};

export async function homePage({ root }) {
  const main = shell(root, { title: 'Wear your creativity' });
  const g = (type, extra = {}) => ({ type, printAreas: { front: { enabled: true, wcm: 28, hcm: 36 }, back: { enabled: true, wcm: 30, hcm: 40 } }, ...extra });
  main.innerHTML = `
  <section class="container hero">
    <div class="hero-grid">
      <div class="hero-copy">
        <div class="label-caps muted">Personalised clothing — Ho Chi Minh City</div>
        <h1 class="display-xl">Wear your<br/>creativity.</h1>
        <p class="body-lg muted">Pick a base garment, add your own text, images and patches, inspect it in 3D, then try it on with your camera before you buy.</p>
        <div class="hero-actions">
          <a class="btn" href="#/shop">Start customising ${arrow}</a>
          <a class="btn-text" href="#/info/howto">How try-on works ${arrow}</a>
        </div>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="tile">${garmentSVG({ garment: g('hoodie'), color: 'black', elements: demoEls('hoodie') })}<span class="label-micro">01 — Hoodie / Black</span></div>
        <div class="tile">${garmentSVG({ garment: g('tshirt'), color: 'white', elements: [{ ...demoEls('tshirt')[0], color: '#111', text: 'SÀI GÒN', size: 16 }] })}<span class="label-micro">02 — Tee / White</span></div>
        <div class="tile">${garmentSVG({ garment: g('jumpsuit'), color: 'olive' })}<span class="label-micro">03 — Jumpsuit / Olive</span></div>
      </div>
    </div>
  </section>

  <section class="container section-lg" aria-labelledby="cats">
    <div class="row-between"><h2 id="cats" class="headline-lg">Shop by garment</h2><a class="btn-text" href="#/shop">View all ${arrow}</a></div>
    <div class="cat-grid">
      ${['tshirt', 'hoodie', 'trousers', 'jumpsuit']
        .map(
          (t, i) => `<a class="cat-card" href="#/shop?type=${t}">
          <div class="img">${garmentSVG({ garment: g(t), color: ['white', 'grey', 'beige', 'black'][i], label: TYPES[t].plural })}</div>
          <div class="meta"><span class="label-caps">${TYPES[t].plural}</span><span class="label-micro muted">0${i + 1}</span></div></a>`
        )
        .join('')}
    </div>
  </section>

  <section class="container section-lg" aria-labelledby="feat">
    <div class="row-between"><h2 id="feat" class="headline-lg">Featured bases</h2><span class="label-caps muted">Hover to preview</span></div>
    <div class="rows" style="margin-top:40px" data-featured>
      <div class="rows-head label-caps"><span>Garment</span><span>Type</span><span>Colours</span><span>From</span></div>
      <div class="loading"><span class="spin"></span></div>
    </div>
  </section>

  <section class="container section-lg" aria-labelledby="how">
    <h2 id="how" class="headline-lg">How it works</h2>
    <div class="how">
      ${[
        ['Choose', 'Browse the catalogue and choose an in-stock garment, size and colour.'],
        ['Customise', 'Add text, upload PNG/JPG images or place patches inside the printable areas.'],
        ['Preview & try on', 'Rotate your design in 3D under different lighting, then try it on with your camera.'],
        ['Order', 'Add to cart and pay securely through our payment partner. We print and deliver.'],
      ]
        .map(([t, d], i) => `<div><div class="n">0${i + 1}</div><h3 class="headline-md">${t}</h3><p class="body-sm muted" style="margin-top:8px">${d}</p></div>`)
        .join('')}
    </div>
  </section>

  <section class="container section-lg">
    <div class="cta-band">
      <div><div class="label-caps" style="opacity:.6;margin-bottom:16px">See it before you buy it</div><h2 class="display-md">Design once.<br/>Love it on arrival.</h2></div>
      <a class="btn" href="#/shop">Start customising ${arrow}</a>
    </div>
  </section>`;

  const box = main.querySelector('[data-featured]');
  const list = await api.featured();
  const byId = Object.fromEntries(list.map((x) => [x.id, x]));
  box.innerHTML = `<div class="rows-head label-caps"><span>Garment</span><span>Type</span><span>Colours</span><span>From</span></div>${list
    .map(
      (x) => `<a class="list-row" href="#/garment/${x.id}" data-preview="${x.id}">
        <span>${esc(x.name)}</span><span>${esc(TYPES[x.type].label)}</span>
        <span class="body-sm">${x.colors.map((c) => colourById(c).name).join(', ')}</span><span class="tabular">${fmtVND(x.price)}</span></a>`
    )
    .join('')}`;
  bindHoverPreview(box, (id) => garmentImage(byId[id], byId[id].colors[0]));
}
