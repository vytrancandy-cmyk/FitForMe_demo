// 4.1 Admin Catalogue Management (UC-08) and 4.2 Admin Order Management (UC-09).
import { esc, fmtVND, fmtDate, fmtDateTime, qs, debounce, readFileAsDataURL, downscaleImage } from '../core/util.js';
import { toast, modal, confirmDialog, spinner, errorState } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { refreshUser } from '../core/state.js';
import { garmentImage, designThumb, TYPES, TYPE_IDS, SIZES, COLOURS, colourById } from '../garments.js';
import * as api from '../services/backend.js';

export const statusClass = (s) =>
  ({ 'Pending payment': 'st-pending', Confirmed: 'st-confirmed', 'In production': 'st-production', Shipped: 'st-shipped', Delivered: 'st-delivered', Cancelled: 'st-cancelled' })[s] || '';
const statusTag = (s) => `<span class="status ${statusClass(s)}">${esc(s)}</span>`;

/** Admin chrome + access check (FR-61, NFR-08). Returns the body element or null when denied. */
async function adminShell(root, active, title) {
  document.title = `${title} – FitForMe Admin`;
  root.innerHTML = spinner('Checking access');
  let admin;
  try {
    admin = await api.adminCheck(title);
  } catch {
    const u = refreshUser();
    root.innerHTML = `<div class="admin-denied"><div><div class="label-caps warn">403</div><h1 class="display-md" style="margin:12px 0 16px">Access denied</h1>
      <p class="body-sm muted">Admin pages are available only to Admin accounts. This attempt has been logged.</p>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:28px">${u ? '' : '<a class="btn" href="#/auth?tab=login&next=/admin/catalogue">Sign in as admin</a>'}<a class="btn btn-outline" href="#/">Back to store</a></div></div></div>`;
    return null;
  }
  root.innerHTML = `<div class="admin">
    <aside class="admin-side"><a class="brand" href="#/admin/catalogue">FitForMe</a><div class="label-micro">Admin</div>
      <nav aria-label="Admin"><a href="#/admin/catalogue" ${active === 'catalogue' ? 'aria-current="page"' : ''}>Catalogue Management</a><a href="#/admin/orders" ${active === 'orders' ? 'aria-current="page"' : ''}>Order Management</a></nav>
      <div class="side-foot"><a class="label-caps muted" href="#/">← View store</a></div></aside>
    <div class="admin-main">
      <div class="admin-top"><span class="body-sm"><span class="muted">Signed in as</span> ${esc(admin.email)}</span><button class="nav-link" data-logout>Log out</button></div>
      <div class="admin-body" data-body></div>
      <footer class="admin-foot label-micro"><span>FitForMe Admin · Prototype v2.0</span><span>Inventory & payments via simulated external services</span></footer>
    </div></div>`;
  qs('[data-logout]', root).addEventListener('click', async () => {
    await api.logout();
    navigate('#/', { force: true });
  });
  return qs('[data-body]', root);
}

// ======================= Catalogue =======================
export async function adminCataloguePage({ root, query }) {
  const body = await adminShell(root, 'catalogue', 'Catalogue Management');
  if (!body) return;
  let tab = query.get('tab') === 'patches' ? 'patches' : 'garments';
  const filt = { q: '', status: '' };
  body.innerHTML = `<div class="row-between"><div><div class="label-caps muted">Admin</div><h1 class="display-md" style="margin-top:8px">Catalogue Management</h1></div></div>
    <div class="subtabs" role="tablist"><button role="tab" data-tab="garments">Garments</button><button role="tab" data-tab="patches">Patch library</button></div>
    <div data-panel></div>`;
  const panel = qs('[data-panel]', body);
  const drawTab = () => {
    body.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    history.replaceState(null, '', `#/admin/catalogue${tab === 'patches' ? '?tab=patches' : ''}`);
    tab === 'garments' ? garments() : patches();
  };
  body.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => ((tab = b.dataset.tab), drawTab())));

  async function garments() {
    panel.innerHTML = `<div class="toolbar"><input class="input grow" type="search" placeholder="Search garments by name or category" aria-label="Search garments" data-q value="${esc(filt.q)}"/>
      <select class="select" data-st aria-label="Status"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
      <button class="btn" data-new>+ Add new garment</button></div><div data-table>${spinner('Loading')}</div>`;
    qs('[data-st]', panel).value = filt.status;
    const table = qs('[data-table]', panel);
    const load = async () => {
      const list = await api.adminListGarments(filt);
      table.innerHTML = list.length
        ? `<div class="table-wrap"><table class="table"><thead><tr><th>Image</th><th>Garment</th><th>Category</th><th class="num">Price</th><th class="num">Total stock</th><th>Status</th><th class="num">Actions</th></tr></thead><tbody>
          ${list
            .map(
              (g) => `<tr><td><div class="thumb">${garmentImage(g, g.colors[0])}</div></td><td><strong>${esc(g.name)}</strong><div class="label-micro muted">${g.colors.length} colours · ${g.sizes.join(' ')}</div></td>
              <td>${esc(g.category)}</td><td class="num tabular">${fmtVND(g.price)}</td><td class="num tabular">${g.totalStock}${g.inStock ? '' : ' <span class="tag tag-err">Out</span>'}</td>
              <td><span class="status ${g.active ? 'st-active' : 'st-inactive'}">${g.active ? 'Active' : 'Inactive'}</span></td>
              <td><div class="actions"><button class="btn-text" data-edit="${g.id}">Edit</button><button class="btn-text ${g.active ? 'warn' : ''}" data-toggle="${g.id}" data-active="${g.active}">${g.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>`
            )
            .join('')}</tbody></table></div>`
        : '<div class="state-box"><p class="headline-md">No garments found</p></div>';
      table.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => garmentForm(await api.adminGetGarment(b.dataset.edit), load)));
      table.querySelectorAll('[data-toggle]').forEach((b) =>
        b.addEventListener('click', async () => {
          const g = list.find((x) => x.id === b.dataset.toggle);
          const deactivate = b.dataset.active === 'true';
          const ok = await confirmDialog(
            deactivate ? `Deactivate ${g.name}?` : `Activate ${g.name}?`,
            deactivate ? 'Customers will no longer find or customise this garment. Existing carts and orders containing it are not changed.' : 'The garment will be visible in the catalogue again.',
            deactivate ? 'Deactivate' : 'Activate',
            deactivate
          );
          if (!ok) return;
          await api.adminSetActive(g.id, !deactivate);
          toast(deactivate ? 'Garment deactivated.' : 'Garment activated.');
          load();
        })
      );
    };
    qs('[data-q]', panel).addEventListener('input', debounce((e) => ((filt.q = e.target.value), load()), 250));
    qs('[data-st]', panel).addEventListener('change', (e) => ((filt.status = e.target.value), load()));
    qs('[data-new]', panel).addEventListener('click', () => garmentForm(null, load));
    load();
  }

  async function patches() {
    panel.innerHTML = `<div class="toolbar"><span class="grow body-sm muted">Patches customers can place on printable areas. PNG, up to 5 MB.</span><button class="btn" data-newp>+ Add patch</button></div><div data-ptable>${spinner('Loading')}</div>`;
    const load = async () => {
      const list = await api.listPatches();
      const t = qs('[data-ptable]', panel);
      t.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>Image</th><th>Name</th><th class="num">Actions</th></tr></thead><tbody>
        ${list.map((p) => `<tr><td><div class="thumb"><img src="${esc(p.src)}" alt=""/></div></td><td>${esc(p.name)}</td><td><div class="actions"><button class="btn-text" data-pe="${p.id}">Edit</button><button class="btn-text warn" data-pr="${p.id}">Remove</button></div></td></tr>`).join('') || '<tr><td colspan="3">No patches.</td></tr>'}
        </tbody></table></div>`;
      t.querySelectorAll('[data-pe]').forEach((b) => b.addEventListener('click', () => patchForm(list.find((p) => p.id === b.dataset.pe), load)));
      t.querySelectorAll('[data-pr]').forEach((b) =>
        b.addEventListener('click', async () => {
          const p = list.find((x) => x.id === b.dataset.pr);
          if (!(await confirmDialog(`Remove “${p.name}”?`, 'Customers will no longer be able to add this patch. Existing designs keep it.', 'Remove', true))) return;
          await api.adminRemovePatch(p.id);
          toast('Patch removed.');
          load();
        })
      );
    };
    qs('[data-newp]', panel).addEventListener('click', () => patchForm(null, load));
    load();
  }
  drawTab();
}

function showErrors(form, fields = {}) {
  form.querySelectorAll('[data-e]').forEach((el) => {
    el.textContent = fields[el.dataset.e] || '';
    el.hidden = !fields[el.dataset.e];
  });
  form.querySelectorAll('[name]').forEach((i) => i.setAttribute('aria-invalid', fields[i.name] ? 'true' : 'false'));
  form.querySelector('[aria-invalid=true]')?.focus();
}

/** Add / edit garment form (FR-63 – FR-65). */
function garmentForm(g, onSaved) {
  const isNew = !g;
  const d = g
    ? structuredClone({ id: g.id, name: g.name, type: g.type, price: g.price, description: g.description, images: g.images || [], useRender: g.useRender, sizes: g.sizes, colors: g.colors, printAreas: g.printAreas, model: g.model, stock: g.stock, featured: g.featured })
    : { name: '', type: 'tshirt', price: '', description: '', images: [], useRender: false, sizes: ['S', 'M', 'L'], colors: ['black', 'white'], printAreas: { front: { enabled: true, wcm: 28, hcm: 36 }, back: { enabled: true, wcm: 32, hcm: 44 } }, model: '', stock: {}, featured: false };
  const err = (k) => `<span class="err-text" data-e="${k}" hidden></span>`;
  const form = document.createElement('form');
  form.noValidate = true;
  const stockGrid = () => `<table><thead><tr><th></th>${d.colors.map((c) => `<th><span class="swatch swatch-sm" style="display:inline-block;background:${colourById(c).hex};vertical-align:middle"></span> ${colourById(c).name}</th>`).join('')}</tr></thead><tbody>
      ${SIZES.filter((s) => d.sizes.includes(s)).map((s) => `<tr><th>${s}</th>${d.colors.map((c) => `<td><input type="number" min="0" step="1" data-stock="${s}|${c}" value="${d.stock[`${s}|${c}`] ?? 0}" aria-label="Stock ${s} ${colourById(c).name}"/></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const imgList = () =>
    `${d.useRender ? '<figure title="Generated render"><span class="label-micro muted">Render</span></figure>' : ''}${d.images.map((src, i) => `<figure><img src="${esc(src)}" alt=""/><button type="button" data-rmimg="${i}" aria-label="Remove image">✕</button></figure>`).join('')}`;
  form.innerHTML = `
    <div class="form-error" data-formerr hidden></div>
    <div class="form-grid">
      <label class="field"><span class="label-caps">Name *</span><input class="input" name="name" value="${esc(d.name)}"/>${err('name')}</label>
      <label class="field"><span class="label-caps">Category *</span><select class="select" name="type">${TYPE_IDS.map((t) => `<option value="${t}" ${t === d.type ? 'selected' : ''}>${TYPES[t].label}</option>`).join('')}</select>${err('type')}</label>
      <label class="field"><span class="label-caps">Base price (VND) *</span><input class="input" name="price" type="number" step="1000" value="${esc(d.price)}"/>${err('price')}</label>
      <label class="field" style="align-self:end"><span class="check"><input type="checkbox" name="featured" ${d.featured ? 'checked' : ''}/> Featured on home page</span></label>
      <label class="field full"><span class="label-caps">Description *</span><textarea class="textarea" name="description">${esc(d.description)}</textarea>${err('description')}</label>
    </div>
    <div class="form-section"><h3 class="label-caps">Images *</h3>
      <input type="file" name="images" accept=".jpg,.jpeg,.png,.webp" multiple aria-label="Upload images (JPG, PNG or WEBP)"/>
      <label class="check" style="margin-top:10px"><input type="checkbox" data-render ${d.useRender ? 'checked' : ''}/> Also use the generated FitForMe render</label>
      <div class="img-list" data-imgs>${imgList()}</div>${err('images')}</div>
    <div class="form-section"><h3 class="label-caps">Sizes *</h3><div class="chips">${SIZES.map((s) => `<label class="check"><input type="checkbox" data-size value="${s}" ${d.sizes.includes(s) ? 'checked' : ''}/>${s}</label>`).join('')}</div>${err('sizes')}</div>
    <div class="form-section"><h3 class="label-caps">Colours *</h3><div class="chips">${COLOURS.map((c) => `<label class="check"><input type="checkbox" data-colour value="${c.id}" ${d.colors.includes(c.id) ? 'checked' : ''}/><span class="swatch swatch-sm" style="background:${c.hex};margin-top:4px"></span>${c.name}</label>`).join('')}</div>${err('colors')}</div>
    <div class="form-section"><h3 class="label-caps">Printable areas *</h3><div data-areas></div>${err('printAreas')}</div>
    <div class="form-section"><h3 class="label-caps">3D model file *</h3><input type="file" name="model" accept=".glb,.gltf,.obj" aria-label="3D model file"/> <span class="body-sm muted" data-modelname>${d.model ? `Current: ${esc(d.model)}` : 'No file'}</span>${err('model')}</div>
    <div class="form-section"><h3 class="label-caps">Stock per size–colour *</h3><p class="body-sm muted" style="margin-bottom:10px">Sent to the Inventory System on save.</p><div class="stock-grid" data-stockgrid>${stockGrid()}</div>${err('stock')}</div>
    <div class="modal-actions"><button type="button" class="btn btn-outline" data-cancel>Cancel</button><button class="btn" type="submit">Save garment</button></div>`;
  const areaRows = () => {
    const tpl = TYPES[form.elements.type.value].areas;
    qs('[data-areas]', form).innerHTML = Object.entries(tpl)
      .map(([id, a]) => {
        const v = d.printAreas[id] || { enabled: false, wcm: 20, hcm: 20 };
        return `<div class="area-row"><label class="check"><input type="checkbox" data-aen="${id}" ${v.enabled ? 'checked' : ''}/> ${a.label}</label>
          <label><span class="sr-only">${a.label} max width cm</span><input class="input" type="number" min="0" step="0.5" data-aw="${id}" value="${v.wcm}" placeholder="Max width (cm)"/></label>
          <label><span class="sr-only">${a.label} max height cm</span><input class="input" type="number" min="0" step="0.5" data-ah="${id}" value="${v.hcm}" placeholder="Max height (cm)"/></label></div>`;
      })
      .join('');
  };
  const readStock = () => form.querySelectorAll('[data-stock]').forEach((i) => (d.stock[i.dataset.stock] = i.value));
  const readAreas = () => {
    const pa = {};
    Object.keys(TYPES[form.elements.type.value].areas).forEach((id) => (pa[id] = { enabled: qs(`[data-aen="${id}"]`, form).checked, wcm: qs(`[data-aw="${id}"]`, form).value, hcm: qs(`[data-ah="${id}"]`, form).value }));
    return pa;
  };
  areaRows();
  form.elements.type.addEventListener('change', areaRows);
  form.querySelectorAll('[data-size],[data-colour]').forEach((c) =>
    c.addEventListener('change', () => {
      readStock();
      d.sizes = [...form.querySelectorAll('[data-size]:checked')].map((x) => x.value);
      d.colors = [...form.querySelectorAll('[data-colour]:checked')].map((x) => x.value);
      qs('[data-stockgrid]', form).innerHTML = stockGrid();
    })
  );
  const bindImgs = () =>
    form.querySelectorAll('[data-rmimg]').forEach((b) =>
      b.addEventListener('click', () => {
        d.images.splice(+b.dataset.rmimg, 1);
        qs('[data-imgs]', form).innerHTML = imgList();
        bindImgs();
      })
    );
  bindImgs();
  qs('[data-render]', form).addEventListener('change', (e) => {
    d.useRender = e.target.checked;
    qs('[data-imgs]', form).innerHTML = imgList();
    bindImgs();
  });
  form.elements.images.addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    const bad = files.filter((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type));
    if (bad.length) showErrors(form, { images: `${bad.map((f) => f.name).join(', ')}: images must be JPG, PNG or WEBP.` });
    for (const f of files.filter((x) => !bad.includes(x))) {
      try {
        const { src } = await downscaleImage(await readFileAsDataURL(f), 600, 'image/jpeg');
        d.images.push(src);
      } catch {
        toast(`Could not read ${f.name}.`, 'error');
      }
    }
    qs('[data-imgs]', form).innerHTML = imgList();
    bindImgs();
  });
  form.elements.model.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (f) {
      d.model = f.name;
      qs('[data-modelname]', form).textContent = `Selected: ${f.name}`;
    }
  });

  modal({
    title: isNew ? 'Add new garment' : `Edit ${g.name}`,
    body: form,
    wide: true,
    actions: [],
    onMount: (_, close) => {
      qs('[data-cancel]', form).addEventListener('click', () => close(null)); // AF4: discard
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        readStock();
        const btn = qs('button[type=submit]', form);
        btn.disabled = true;
        try {
          const f = form.elements;
          await api.adminSaveGarment({ ...d, name: f.name.value, type: f.type.value, price: f.price.value, description: f.description.value, featured: f.featured.checked, printAreas: readAreas() });
          toast('Garment saved', 'success');
          close(true);
          onSaved();
        } catch (ex) {
          if (ex.details?.fields) {
            showErrors(form, ex.details.fields);
            const fe = qs('[data-formerr]', form);
            fe.hidden = false;
            fe.textContent = 'Please fix the highlighted fields. Your entries have been kept.';
          } else toast(ex.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });
    },
  });
}

function patchForm(p, onSaved) {
  const form = document.createElement('form');
  form.noValidate = true;
  let src = null;
  form.innerHTML = `<label class="field"><span class="label-caps">Name *</span><input class="input" name="name" value="${esc(p?.name || '')}"/><span class="err-text" data-e="name" hidden></span></label>
    <div class="field"><span class="label-caps field-label">Image (PNG, max 5 MB) ${p ? '' : '*'}</span>${p ? `<img src="${esc(p.src)}" alt="" style="width:64px;margin-bottom:8px" data-pimg/>` : ''}<input type="file" name="src" accept=".png,image/png"/><span class="err-text" data-e="src" hidden></span></div>
    <div class="modal-actions"><button type="button" class="btn btn-outline" data-cancel>Cancel</button><button class="btn">Save patch</button></div>`;
  form.elements.src.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    src = null;
    if (!f) return;
    if (f.type !== 'image/png') return showErrors(form, { src: 'Patch image must be a PNG.' });
    if (f.size > 5 * 1024 * 1024) return showErrors(form, { src: 'Patch image must be 5 MB or smaller.' });
    showErrors(form, {});
    src = (await downscaleImage(await readFileAsDataURL(f), 300, 'image/png')).src;
  });
  modal({
    title: p ? 'Edit patch' : 'Add patch',
    body: form,
    actions: [],
    onMount: (_, close) => {
      qs('[data-cancel]', form).addEventListener('click', () => close(null));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api.adminSavePatch({ id: p?.id, name: form.elements.name.value, src });
          toast('Patch saved', 'success');
          close(true);
          onSaved();
        } catch (ex) {
          if (ex.details?.fields) showErrors(form, ex.details.fields);
          else toast(ex.message, 'error');
        }
      });
    },
  });
}

// ======================= Orders =======================
export async function adminOrdersPage({ root, query }) {
  const body = await adminShell(root, 'orders', 'Order Management');
  if (!body) return;
  const f = { q: query.get('q') || '', status: query.get('status') || '', from: '', to: '' };
  body.innerHTML = `<div><div class="label-caps muted">Admin</div><h1 class="display-md" style="margin-top:8px">Order Management</h1></div>
    <form class="toolbar" data-filters role="search">
      <label class="grow"><span class="label-micro muted">Search</span><input class="input" type="search" name="q" placeholder="Order ID or customer name" value="${esc(f.q)}"/></label>
      <label><span class="label-micro muted">Status</span><select class="select" name="status"><option value="">All statuses</option>${api.ORDER_STATUSES.map((s) => `<option ${s === f.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label><span class="label-micro muted">From</span><input class="input" type="date" name="from"/></label>
      <label><span class="label-micro muted">To</span><input class="input" type="date" name="to"/></label>
      <button type="button" class="btn btn-outline btn-sm" data-clear>Clear</button>
    </form>
    <div data-list>${spinner('Loading orders')}</div>`;
  const list = qs('[data-list]', body);
  const form = qs('[data-filters]', body);
  const load = async () => {
    Object.assign(f, Object.fromEntries(new FormData(form)));
    const orders = await api.adminListOrders(f);
    list.innerHTML = orders.length
      ? `<p class="label-micro muted" style="margin-bottom:10px">${orders.length} order(s) · newest first</p><div class="table-wrap"><table class="table"><thead><tr><th>Order ID</th><th>Customer</th><th>Order date</th><th class="num">Total</th><th>Status</th><th class="num"></th></tr></thead><tbody>
        ${orders.map((o) => `<tr class="click" data-o="${o.id}" tabindex="0"><td><strong>${esc(o.id)}</strong></td><td>${esc(o.customerName)}</td><td class="tabular">${fmtDateTime(o.createdAt)}</td><td class="num tabular">${fmtVND(o.total)}</td><td>${statusTag(o.status)}</td><td class="num"><a class="btn-text" href="#/admin/orders/${o.id}">View →</a></td></tr>`).join('')}
        </tbody></table></div>`
      : '<div class="state-box"><p class="headline-md">No orders found</p></div>';
    list.querySelectorAll('[data-o]').forEach((tr) => {
      tr.addEventListener('click', (e) => !e.target.closest('a') && navigate(`#/admin/orders/${tr.dataset.o}`));
      tr.addEventListener('keydown', (e) => e.key === 'Enter' && navigate(`#/admin/orders/${tr.dataset.o}`));
    });
  };
  form.addEventListener('input', debounce(load, 250));
  form.addEventListener('submit', (e) => e.preventDefault());
  qs('[data-clear]', body).addEventListener('click', () => {
    form.reset();
    form.elements.q.value = '';
    form.elements.status.value = '';
    load();
  });
  load();
  window.addEventListener('ffm:data', load);
  return { cleanup: () => window.removeEventListener('ffm:data', load) };
}

export async function adminOrderDetailPage({ root, params }) {
  const body = await adminShell(root, 'orders', 'Order details');
  if (!body) return;
  const draw = async () => {
    let o;
    try {
      o = await api.adminGetOrder(params[0]);
    } catch (e) {
      body.innerHTML = errorState('No orders found', 'Back to orders');
      qs('[data-retry]', body).addEventListener('click', () => navigate('#/admin/orders'));
      return;
    }
    const next = api.nextStatus(o.status);
    const canCancel = o.status === 'Confirmed';
    body.innerHTML = `<a class="btn-text muted" href="#/admin/orders">← All orders</a>
      <div class="row-between" style="margin-top:20px"><div><div class="label-caps muted">Order</div><h1 class="display-md" style="margin-top:8px">${esc(o.id)}</h1>
        <div style="margin-top:10px">${statusTag(o.status)} <span class="body-sm muted">· Placed ${fmtDateTime(o.createdAt)}</span></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          ${canCancel ? '<button class="btn btn-outline" data-cancel>Cancel order</button>' : ''}
          ${next ? `<button class="btn" data-advance>Update status → ${esc(next)}</button>` : ''}
        </div></div>
      ${!next && !canCancel ? `<p class="body-sm muted" style="margin-top:12px">Orders in “${esc(o.status)}” can't be updated.</p>` : ''}
      <div class="order-detail">
        <div>
          <div class="panel"><h3 class="label-caps">Items</h3>
            <div class="table-wrap" style="border:0"><table class="table"><thead><tr><th></th><th>Garment</th><th>Size</th><th>Colour</th><th class="num">Qty</th><th class="num">Line total</th></tr></thead><tbody>
            ${o.items.map((i) => `<tr><td><div class="thumb">${designThumb(i)}</div></td><td><strong>${esc(i.name)}</strong><div class="label-micro muted">${i.design.elements.length} element(s)</div></td><td>${esc(i.size)}</td><td>${colourById(i.color).name}</td><td class="num">${i.qty}</td><td class="num tabular">${fmtVND(i.lineTotal)}</td></tr>`).join('')}
            </tbody></table></div>
            <div class="row-between" style="margin-top:16px"><span class="label-caps">Total</span><span class="headline-md tabular">${fmtVND(o.total)}</span></div></div>
          <div class="panel"><h3 class="label-caps">Order status timeline</h3>
            <ol class="timeline">${o.timeline.map((t) => `<li><div class="body-sm strong">${esc(t.status)}</div><div class="label-micro muted">${fmtDateTime(t.at)} · ${esc(t.source)}</div></li>`).join('')}</ol></div>
        </div>
        <div>
          <div class="panel"><h3 class="label-caps">Customer &amp; shipping</h3>
            <p class="body-sm"><strong>${esc(o.customerName)}</strong><br/>${esc(o.email)}</p>
            <p class="body-sm" style="margin-top:12px">${o.shipping ? `${esc(o.shipping.name)} · ${esc(o.shipping.phone)}<br/>${esc(o.shipping.address)}<br/>${esc(o.shipping.city)}` : '<span class="muted">Not provided yet (entered on the Payment Gateway).</span>'}</p></div>
          <div class="panel"><h3 class="label-caps">Payment</h3>
            <dl class="spec-list" style="grid-template-columns:110px 1fr"><dt>Status</dt><dd>${esc(o.payment.status)}</dd><dt>Method</dt><dd>${esc(o.payment.method || '–')}</dd><dt>Transaction</dt><dd>${esc(o.payment.transactionId || '–')}</dd>
            ${o.expiresAt && o.status === 'Pending payment' ? `<dt>Expires</dt><dd>${fmtDateTime(o.expiresAt)}</dd>` : ''}</dl>
            ${o.refunds.length ? `<div class="form-section"><div class="label-micro muted">Refunds</div>${o.refunds.map((r) => `<div class="body-sm">${esc(r.id)} · ${fmtVND(r.amount)} · ${esc(r.status)} · ${fmtDate(r.at)}</div>`).join('')}</div>` : ''}
            ${o.paymentLog?.length ? `<div class="form-section"><div class="label-micro muted">Gateway log</div>${o.paymentLog.map((l) => `<div class="body-sm">${fmtDateTime(l.at)} · ${esc(l.event)}</div>`).join('')}</div>` : ''}</div>
        </div>
      </div>`;
    qs('[data-advance]', body)?.addEventListener('click', async () => {
      if (!(await confirmDialog('Update order status?', `Move order ${o.id} from “${o.status}” to “${next}”? This will be recorded with your admin account.`, `Move to ${next}`))) return; // AF4
      try {
        await api.adminAdvanceOrder(o.id, o.status);
        toast('Status updated', 'success');
      } catch (e) {
        toast(e.message, 'error');
      }
      draw();
    });
    qs('[data-cancel]', body)?.addEventListener('click', async () => {
      if (!(await confirmDialog('Cancel this order?', `Order ${o.id} will be cancelled, its stock returned to the Inventory System, and a full refund of ${fmtVND(o.total)} requested from the Payment Gateway. This cannot be undone.`, 'Cancel order', true, 'Keep order'))) return;
      try {
        await api.adminCancelOrder(o.id, o.status);
        toast('Order cancelled and refund requested.', 'success');
      } catch (e) {
        toast(e.message, 'error');
      }
      draw();
    });
  };
  draw();
}
