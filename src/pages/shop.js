// 3.3 Catalogue (UC-02): search, filters, in-stock-first ordering, 20 per page, grid/list toggle.
import { shell } from '../layout.js';
import { esc, fmtVND, debounce, qs, plural } from '../core/util.js';
import { errorState, arrow, bindHoverPreview } from '../core/ui.js';
import { garmentImage, TYPES, TYPE_IDS, SIZES, COLOURS, colourById } from '../garments.js';
import * as api from '../services/backend.js';

const KEYS = ['q', 'type', 'size', 'color', 'min', 'max', 'sort', 'page', 'view'];

export function shopPage({ root, query }) {
  const main = shell(root, { title: 'Shop' });
  const st = Object.fromEntries(KEYS.map((k) => [k, query.get(k) || '']));
  st.sort ||= 'featured';
  st.view ||= 'grid';
  let lastItems = {};

  const filtersActive = () => !!(st.q || st.type || st.size || st.color || st.min || st.max);

  main.innerHTML = `<div class="container">
    <div class="page-head"><div class="label-caps muted">Catalogue</div><h1 class="display-md">Shop base garments</h1></div>
    <div class="shop-layout">
      <aside class="filters" aria-label="Filters" data-filters>
        <div class="filter-group"><label class="field-label label-caps" for="f-q">Search</label><input class="input" id="f-q" type="search" placeholder="e.g. hoodie" value="${esc(st.q)}"/></div>
        <fieldset class="filter-group"><legend class="label-caps muted">Garment type</legend><div class="chips">${TYPE_IDS.map((t) => `<button class="chip" data-f="type" data-v="${t}">${TYPES[t].label}</button>`).join('')}</div></fieldset>
        <fieldset class="filter-group"><legend class="label-caps muted">Size</legend><div class="chips">${SIZES.map((s) => `<button class="chip" data-f="size" data-v="${s}">${s}</button>`).join('')}</div></fieldset>
        <fieldset class="filter-group"><legend class="label-caps muted">Colour</legend><div class="swatches">${COLOURS.map((c) => `<button class="swatch" style="background:${c.hex}" data-f="color" data-v="${c.id}" aria-label="${c.name}" title="${c.name}"></button>`).join('')}</div></fieldset>
        <fieldset class="filter-group"><legend class="label-caps muted">Price range (₫)</legend><div class="price-range">
          <label><span class="sr-only">Minimum price</span><input class="input" type="number" min="0" step="10000" placeholder="Min" data-price="min" value="${esc(st.min)}"/></label>
          <label><span class="sr-only">Maximum price</span><input class="input" type="number" min="0" step="10000" placeholder="Max" data-price="max" value="${esc(st.max)}"/></label></div></fieldset>
        <div class="filter-group"><button class="btn btn-outline btn-block btn-sm" data-clear>Clear filters</button></div>
      </aside>
      <section aria-labelledby="results-h">
        <div class="shop-toolbar">
          <div><h2 id="results-h" class="label-caps" data-count aria-live="polite"></h2></div>
          <div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
            <button class="btn btn-outline btn-sm filters-toggle" data-ftoggle aria-expanded="false">Filters</button>
            <label class="label-caps muted" style="display:flex;gap:8px;align-items:center">Sort
              <select class="select" data-sort><option value="featured">Featured</option><option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label>
            <div class="toggle" role="group" aria-label="View"><button data-view="grid">Grid</button><span aria-hidden="true">|</span><button data-view="list">List</button></div>
          </div>
        </div>
        <div data-results></div>
        <nav class="pager" data-pager aria-label="Pagination"></nav>
      </section>
    </div></div>`;

  const results = qs('[data-results]', main);
  const syncControls = () => {
    main.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', String(st[b.dataset.f] === b.dataset.v)));
    qs('[data-sort]', main).value = st.sort;
    main.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(st.view === b.dataset.view)));
    const params = new URLSearchParams(Object.entries(st).filter(([k, v]) => v && !(k === 'sort' && v === 'featured') && !(k === 'view' && v === 'grid') && !(k === 'page' && v == 1)));
    history.replaceState(null, '', `#/shop${params.toString() ? `?${params}` : ''}`);
  };

  const card = (g) => `<a class="card ${g.inStock ? '' : 'is-oos'}" href="#/garment/${g.id}">
      <div class="img">${garmentImage(g, st.color && g.colors.includes(st.color) ? st.color : g.colors[0])}${g.inStock ? '' : '<span class="tag tag-solid">Out of stock</span>'}</div>
      <div class="meta"><div class="meta-top"><span class="body-sm strong">${esc(g.name)}</span><span class="body-sm tabular">${fmtVND(g.price)}</span></div>
      <span class="label-micro muted">${esc(TYPES[g.type].label)}</span>
      <div class="swatches" aria-label="Available colours: ${g.colors.map((c) => colourById(c).name).join(', ')}">${g.colors.map((c) => `<span class="swatch swatch-sm" style="background:${colourById(c).hex}"></span>`).join('')}</div>
      <span class="btn-text" style="margin-top:8px">View details ${arrow}</span></div></a>`;

  const row = (g) => `<a class="list-row" href="#/garment/${g.id}" data-preview="${g.id}"><span>${esc(g.name)} ${g.inStock ? '' : '<span class="tag tag-grey">Out of stock</span>'}</span><span>${esc(TYPES[g.type].label)}</span><span class="body-sm">${g.colors.length} colours</span><span class="tabular">${fmtVND(g.price)}</span></a>`;

  let reqId = 0;
  async function refresh() {
    syncControls();
    const id = ++reqId;
    results.innerHTML = `<div class="product-grid">${Array.from({ length: 8 }, () => '<div><div class="skeleton" style="aspect-ratio:3/4"></div><div class="skeleton" style="height:14px;margin-top:14px;width:60%"></div></div>').join('')}</div>`;
    try {
      const r = await api.listGarments(st);
      if (id !== reqId) return;
      lastItems = Object.fromEntries(r.items.map((g) => [g.id, g]));
      qs('[data-count]', main).textContent = filtersActive() ? (r.total ? `${plural(r.total, 'result')}` : '0 results') : `All garments · ${r.total}`;
      if (!r.total) {
        results.innerHTML = `<div class="state-box"><p class="headline-md">No garments match your search</p><button class="btn" data-clear2>Clear filters</button></div>`;
        qs('[data-clear2]', results).addEventListener('click', clear);
      } else if (st.view === 'list') {
        results.innerHTML = `<div class="rows"><div class="rows-head label-caps"><span>Garment</span><span>Type</span><span>Colours</span><span>Price</span></div>${r.items.map(row).join('')}</div>`;
      } else results.innerHTML = `<div class="product-grid">${r.items.map(card).join('')}</div>`;
      const pager = qs('[data-pager]', main);
      pager.innerHTML =
        r.pages > 1
          ? `<button data-page="${r.page - 1}" ${r.page === 1 ? 'disabled' : ''} aria-label="Previous page">←</button>${Array.from({ length: r.pages }, (_, i) => `<button data-page="${i + 1}" ${i + 1 === r.page ? 'aria-current="page"' : ''}>${i + 1}</button>`).join('')}<button data-page="${r.page + 1}" ${r.page === r.pages ? 'disabled' : ''} aria-label="Next page">→</button>`
          : '';
    } catch (e) {
      if (id !== reqId) return;
      qs('[data-count]', main).textContent = '';
      results.innerHTML = errorState(`${e.message} Please check your connection and try again.`);
      qs('[data-retry]', results).addEventListener('click', refresh); // FR-18
    }
  }

  const set = (k, v) => {
    st[k] = v;
    st.page = '';
    refresh();
  };
  function clear() {
    ['q', 'type', 'size', 'color', 'min', 'max', 'page'].forEach((k) => (st[k] = ''));
    qs('#f-q', main).value = '';
    main.querySelectorAll('[data-price]').forEach((i) => (i.value = ''));
    refresh();
  }

  main.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => set(b.dataset.f, st[b.dataset.f] === b.dataset.v ? '' : b.dataset.v)));
  qs('#f-q', main).addEventListener('input', debounce((e) => set('q', e.target.value.trim()), 300));
  main.querySelectorAll('[data-price]').forEach((i) => i.addEventListener('input', debounce(() => set(i.dataset.price, i.value), 400)));
  qs('[data-clear]', main).addEventListener('click', clear);
  qs('[data-sort]', main).addEventListener('change', (e) => set('sort', e.target.value));
  main.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => ((st.view = b.dataset.view), refresh())));
  qs('[data-pager]', main).addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (!b || b.disabled) return;
    st.page = b.dataset.page;
    refresh();
    main.querySelector('.page-head').scrollIntoView({ behavior: 'smooth' });
  });
  qs('[data-ftoggle]', main).addEventListener('click', (e) => {
    const open = qs('[data-filters]', main).classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  bindHoverPreview(results, (id) => (lastItems[id] ? garmentImage(lastItems[id], lastItems[id].colors[0]) : ''));
  refresh();
}
