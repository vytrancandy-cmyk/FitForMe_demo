// 3.4 Garment Details (UC-02 steps 4–9): images, description, price, per size–colour stock.
import { shell } from '../layout.js';
import { esc, fmtVND, qs } from '../core/util.js';
import { errorState, arrow, spinner, confirmDialog } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Design } from '../core/state.js';
import { garmentSVG, TYPES, colourById, printAreas } from '../garments.js';
import * as api from '../services/backend.js';

export async function detailPage({ root, params, query }) {
  const main = shell(root, { title: 'Garment details' });
  main.innerHTML = `<div class="container">${spinner('Loading garment')}</div>`;
  let g;
  try {
    g = await api.getGarment(params[0]);
  } catch (e) {
    main.innerHTML = `<div class="container" style="padding-top:64px">${errorState(e.message, 'Back to catalogue')}</div>`;
    qs('[data-retry]', main).addEventListener('click', () => navigate('#/shop'));
    return;
  }
  document.title = `${g.name} – FitForMe`;
  let color = g.colors.includes(query.get('color')) ? query.get('color') : g.colors.find((c) => g.sizes.some((s) => g.stock[`${s}|${c}`] > 0)) || g.colors[0];
  let size = query.get('size') || '';
  let view = 'front';
  let photo = -1; // -1 = rendered views; >=0 = uploaded image index

  const stockOf = (s, c = color) => g.stock[`${s}|${c}`] ?? 0;
  const views = ['front', 'back', 'side'];

  const draw = () => {
    const selStock = size ? stockOf(size) : null;
    const can = size && selStock > 0;
    main.innerHTML = `<div class="container">
      <nav class="breadcrumb label-caps" aria-label="Breadcrumb"><a href="#/shop">Shop</a><span>/</span><a href="#/shop?type=${g.type}">${TYPES[g.type].plural}</a><span>/</span><span aria-current="page">${esc(g.name)}</span></nav>
      <div class="pdp">
        <div class="pdp-gallery">
          <div class="main-img">${photo >= 0 ? `<img class="garment-photo" src="${esc(g.images[photo])}" alt="${esc(g.name)} photo"/>` : garmentSVG({ garment: g, color, view, label: `${g.name}, ${colourById(color).name}, ${view} view` })}</div>
          <div class="thumbs">
            ${views.map((v) => `<button data-view="${v}" aria-pressed="${photo < 0 && view === v}" aria-label="${v} view">${garmentSVG({ garment: g, color, view: v })}</button>`).join('')}
            ${(g.images || []).slice(0, 1).map((src, i) => `<button data-photo="${i}" aria-pressed="${photo === i}" aria-label="Product photo"><img src="${esc(src)}" alt=""/></button>`).join('')}
          </div>
        </div>
        <div class="pdp-info">
          <div class="label-caps muted">${TYPES[g.type].label}</div>
          <h1 class="display-md">${esc(g.name)}</h1>
          <div class="headline-md tabular">${fmtVND(g.price)} <span class="body-sm muted" style="font-weight:400">base price</span></div>
          <p class="body-sm muted" style="margin:16px 0 28px">${esc(g.description)}</p>
          <div class="pdp-block">
            <div class="row-between"><span class="label-caps">Colour</span><span class="body-sm muted">${colourById(color).name}</span></div>
            <div class="swatches">${g.colors.map((c) => `<button class="swatch" style="background:${colourById(c).hex}" aria-label="${colourById(c).name}${g.sizes.every((s) => stockOf(s, c) === 0) ? ' (out of stock)' : ''}" aria-pressed="${c === color}" data-color="${c}"></button>`).join('')}</div>
          </div>
          <div class="pdp-block">
            <div class="row-between"><span class="label-caps">Size</span><a class="label-micro muted link-btn" href="#/info/faq">Size help</a></div>
            <div class="chips" role="group" aria-label="Size">${g.sizes.map((s) => `<button class="chip ${stockOf(s) ? '' : 'oos'}" aria-pressed="${s === size}" data-size="${s}" aria-label="${s}${stockOf(s) ? '' : ', out of stock'}">${s}</button>`).join('')}</div>
            <p class="stock-line" style="margin-top:14px" aria-live="polite">${
              !size ? '<span class="muted">Select a size to check availability.</span>' : selStock > 0 ? `In stock${selStock <= 5 ? ` — only ${selStock} left` : ''}` : '<span class="warn">Out of stock</span> <span class="muted">in this size and colour. Try another combination.</span>'
            }</p>
          </div>
          <div class="pdp-block">
            <button class="btn btn-block" data-customise ${can ? '' : 'disabled aria-disabled="true"'}>${size && !can ? 'Out of stock' : 'Customise this garment'} ${can ? arrow : ''}</button>
            <dl class="spec-list" style="margin-top:28px">
              <dt>Printable areas</dt><dd>${printAreas(g).map((a) => `${a.label} (max ${a.wcm}×${a.hcm} cm)`).join('<br/>')}</dd>
              <dt>Customisation</dt><dd>Text +${fmtVND(30000)} · Image +${fmtVND(50000)} · Patch +${fmtVND(40000)}</dd>
              <dt>Delivery</dt><dd>Free within Vietnam. Made to order.</dd>
            </dl>
          </div>
        </div>
      </div></div>`;
    main.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => ((view = b.dataset.view), (photo = -1), draw())));
    main.querySelectorAll('[data-photo]').forEach((b) => b.addEventListener('click', () => ((photo = +b.dataset.photo), draw())));
    main.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => ((color = b.dataset.color), draw(), main.querySelector(`[data-color="${color}"]`).focus())));
    main.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => ((size = b.dataset.size), draw(), main.querySelector(`[data-size="${size}"]`).focus())));
    qs('[data-customise]', main).addEventListener('click', start);
  };

  async function start() {
    const existing = Design.get();
    if (existing && existing.elements?.length && (existing.garmentId !== g.id || existing.color !== color)) {
      const ok = await confirmDialog('Start a new design?', 'Your current design has not been saved and will be lost.', 'Start new design', true);
      if (!ok) return;
    }
    if (existing && existing.garmentId === g.id && existing.color === color) {
      Design.set({ ...existing, size }); // keep the in-progress design for the same garment & colour
    } else {
      Design.set({ garmentId: g.id, size, color, elements: [], view: printAreas(g)[0]?.view || 'front', createdAt: Date.now() });
    }
    navigate('#/customise');
  }
  draw();
}
