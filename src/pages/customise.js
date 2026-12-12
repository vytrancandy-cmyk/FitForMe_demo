// 3.5 Customisation (UC-03): seven tools, printable areas, move/resize/rotate, 20-step undo/redo.
import { shell } from '../layout.js';
import { esc, fmtVND, qs, uid, readFileAsDataURL, downscaleImage, clamp } from '../core/util.js';
import { toast, modal, confirmDialog, errorState, spinner, arrow } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Design } from '../core/state.js';
import {
  garmentSVG, elementSVG, printAreas, insideArea, elementCm, elSize, colourById, FONTS, MAX_TEXT, MIN_PT,
  designSurcharge, ELEMENT_PRICE,
} from '../garments.js';
import * as api from '../services/backend.js';

const HISTORY_LIMIT = 20; // FR-26
const MAX_UPLOAD = 10 * 1024 * 1024; // FR-21
const TEXT_SWATCHES = ['#000000', '#ffffff', '#d6455d', '#f2c14e', '#2c6fb3', '#3c8a4f', '#ff8c32', '#8a5cd6'];

export async function customisePage({ root }) {
  let design = Design.get();
  if (!design) {
    const main = shell(root, { title: 'Design tool' });
    main.innerHTML = `<div class="container" style="padding-top:64px"><div class="state-box"><p class="headline-md">No design in progress</p><p class="body-sm muted">Choose a garment, size and colour to start customising.</p><a class="btn" href="#/shop">Browse catalogue ${arrow}</a></div></div>`;
    return;
  }
  const main0 = shell(root, { header: 'editor', footer: 'none', title: 'Design tool', headerOpts: { back: { href: `#/garment/${design.garmentId}`, label: 'Back to details' }, title: 'Loading…' } });
  main0.innerHTML = spinner('Opening design tool');
  let garment;
  let patches;
  try {
    [garment, patches] = await Promise.all([api.getGarment(design.garmentId), api.listPatches()]);
  } catch (e) {
    main0.innerHTML = `<div class="container" style="padding-top:64px">${errorState(e.message, 'Back to catalogue')}</div>`;
    qs('[data-retry]', main0).addEventListener('click', () => {
      Design.clear();
      navigate('#/shop', { force: true });
    });
    return;
  }
  const main = shell(root, {
    header: 'editor',
    footer: 'none',
    title: `Customise ${garment.name}`,
    headerOpts: { back: { href: `#/garment/${garment.id}?color=${design.color}&size=${design.size}`, label: 'Back to details' }, title: `${garment.name} · ${design.size} · ${colourById(design.color).name}` },
  });

  const areas = printAreas(garment);
  let activeArea = areas.find((a) => a.view === design.view)?.id || areas[0].id;
  let selectedId = null;
  const past = [];
  const future = [];
  const els = () => design.elements;
  const areaOf = (el) => areas.find((a) => a.id === el.areaId);
  const sel = () => els().find((e) => e.id === selectedId);
  const curArea = () => areas.find((a) => a.id === activeArea);
  const snapshot = () => JSON.stringify(design.elements);
  const persist = () => {
    if (!Design.set(design)) toast('Browser storage is full – your latest change may not survive a reload.', 'error');
  };

  /** Record a change for Undo (FR-26). `before` is the snapshot taken before the change. */
  function commit(before) {
    if (before === snapshot()) return;
    past.push(before);
    if (past.length > HISTORY_LIMIT) past.shift();
    future.length = 0;
    persist();
    renderTools();
  }
  function undo() {
    if (!past.length) return;
    future.push(snapshot());
    design.elements = JSON.parse(past.pop());
    if (!sel()) selectedId = null;
    persist();
    renderAll();
  }
  function redo() {
    if (!future.length) return;
    past.push(snapshot());
    design.elements = JSON.parse(future.pop());
    if (!sel()) selectedId = null;
    persist();
    renderAll();
  }

  main.innerHTML = `<div class="editor">
    <aside class="tool-rail" aria-label="Design tools">
      <div class="label-micro muted" style="padding:0 12px 8px">Tools</div>
      <button class="tool" data-tool="text"><span class="ico" aria-hidden="true">T</span>Add text<kbd>T</kbd></button>
      <button class="tool" data-tool="image"><span class="ico" aria-hidden="true">▣</span>Upload image</button>
      <button class="tool" data-tool="patch"><span class="ico" aria-hidden="true">✦</span>Add patch</button>
      <div class="tool-sep"></div>
      <button class="tool" data-tool="delete"><span class="ico" aria-hidden="true">⌫</span>Delete<kbd>Del</kbd></button>
      <button class="tool" data-tool="undo"><span class="ico" aria-hidden="true">↶</span>Undo<kbd>⌘Z</kbd></button>
      <button class="tool" data-tool="redo"><span class="ico" aria-hidden="true">↷</span>Redo<kbd>⇧⌘Z</kbd></button>
      <div class="tool-sep"></div>
      <button class="tool" data-tool="preview"><span class="ico" aria-hidden="true">◎</span>Preview design</button>
      <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden data-file/>
    </aside>
    <section class="canvas-col" aria-label="Design canvas">
      <div class="canvas-bar">
        <div class="seg" role="group" aria-label="Printable area">${areas.map((a) => `<button data-area="${a.id}">${esc(a.label)}</button>`).join('')}</div>
        <span class="label-micro muted">Drag to move · ■ resize · ● rotate · arrows nudge</span>
      </div>
      <div class="stage" data-stage></div>
      <div class="canvas-foot">
        <div><div class="label-micro muted">Current price</div><div class="headline-md tabular" data-price></div></div>
        <button class="btn" data-preview>Preview design ${arrow}</button>
      </div>
    </section>
    <aside class="props" aria-label="Element properties" data-props></aside>
  </div>`;
  const stage = qs('[data-stage]', main);
  const props = qs('[data-props]', main);
  const fileInput = qs('[data-file]', main);

  // ---------- rendering ----------
  function renderStage() {
    const view = curArea().view;
    design.view = view;
    stage.innerHTML = garmentSVG({ garment, color: design.color, view, elements: els(), showAreas: true, activeArea, selectedId, label: `${garment.name} design canvas, ${view}` });
    main.querySelectorAll('[data-area]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.area === activeArea)));
  }
  function renderTools() {
    qs('[data-tool=undo]', main).disabled = !past.length;
    qs('[data-tool=redo]', main).disabled = !future.length;
    qs('[data-tool=delete]', main).disabled = !selectedId;
    const s = designSurcharge(els());
    qs('[data-price]', main).textContent = fmtVND(garment.price + s);
  }
  function renderProps() {
    const el = sel();
    if (!el) {
      const onView = els().filter((e) => e.view === curArea().view);
      props.innerHTML = `<h2 class="label-caps">Properties</h2>
        <p class="prop-empty">Select an element on the garment, or add text, an image or a patch with the tools on the left.</p>
        <div class="form-section"><h3 class="label-caps muted">Layers on ${esc(curArea().label)}</h3>
          ${onView.length ? `<ul class="layer-list">${onView.map((e) => `<li><button data-pick="${e.id}" aria-pressed="false"><span>${esc(label(e))}</span><span class="muted">${e.type}</span></button></li>`).join('')}</ul>` : '<p class="body-sm muted">No elements yet.</p>'}</div>
        <div class="form-section"><h3 class="label-caps muted">Price</h3><div class="price-lines">
          <div><span>Base garment</span><span>${fmtVND(garment.price)}</span></div>
          ${['text', 'image', 'patch'].map((t) => { const n = els().filter((e) => e.type === t).length; return n ? `<div><span>${n} × ${t} (+${fmtVND(ELEMENT_PRICE[t])})</span><span>${fmtVND(n * ELEMENT_PRICE[t])}</span></div>` : ''; }).join('')}
          <div class="strong" style="color:#000"><span>Total</span><span>${fmtVND(garment.price + designSurcharge(els()))}</span></div></div></div>
        <p class="body-sm muted" style="margin-top:24px">Your design is kept for this browser session only.</p>`;
      props.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => select(b.dataset.pick)));
      return;
    }
    const area = areaOf(el);
    const cm = elementCm(el, area);
    const common = `<label class="field"><span class="label-caps">Rotation <span class="muted" data-rotv>${Math.round(el.rot)}°</span></span><input class="range" type="range" min="-180" max="180" value="${Math.round(el.rot)}" data-rot/></label>
      <p class="body-sm muted" style="margin-top:16px">Printed size: <strong class="tabular" data-cm>${cm.w.toFixed(1)} × ${cm.h.toFixed(1)} cm</strong></p>
      <button class="btn btn-outline btn-block btn-sm" style="margin-top:24px" data-del>Delete element</button>`;
    if (el.type === 'text') {
      props.innerHTML = `<h2 class="label-caps">Text</h2>
        <label class="field"><span class="label-caps">Content</span><textarea class="textarea" maxlength="${MAX_TEXT}" data-text>${esc(el.text)}</textarea>
          <div class="row-between"><span class="err-text" data-textmsg aria-live="polite"></span><span class="counter" data-count>${el.text.length}/${MAX_TEXT}</span></div></label>
        <label class="field"><span class="label-caps">Font</span><select class="select" data-font>${FONTS.map((f) => `<option value="${f.id}" ${f.id === el.font ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>
        <div class="field"><span class="label-caps field-label">Colour</span><div class="color-row">${TEXT_SWATCHES.map((c) => `<button style="background:${c}" data-tc="${c}" aria-label="Colour ${c}"></button>`).join('')}<input type="color" value="${el.color}" data-tcolor aria-label="Custom colour"/></div></div>
        <label class="field"><span class="label-caps">Size (pt)</span><input class="input" type="number" min="${MIN_PT}" max="120" step="1" value="${el.size}" data-size/><span class="err-text" data-sizemsg aria-live="polite"></span></label>
        ${common}`;
      const ta = qs('[data-text]', props);
      let before = null;
      ta.addEventListener('focus', () => (before = snapshot()));
      ta.addEventListener('beforeinput', (e) => {
        if (e.inputType.startsWith('insert') && ta.value.length - (ta.selectionEnd - ta.selectionStart) >= MAX_TEXT) qs('[data-textmsg]', props).textContent = 'Maximum 200 characters';
      });
      ta.addEventListener('paste', (e) => {
        const add = (e.clipboardData?.getData('text') || '').length;
        if (ta.value.length - (ta.selectionEnd - ta.selectionStart) + add > MAX_TEXT) qs('[data-textmsg]', props).textContent = 'Maximum 200 characters';
      });
      ta.addEventListener('input', () => {
        const prev = el.text;
        el.text = ta.value.slice(0, MAX_TEXT);
        qs('[data-count]', props).textContent = `${el.text.length}/${MAX_TEXT}`;
        if (el.text.length < MAX_TEXT) qs('[data-textmsg]', props).textContent = '';
        if (!fitInside(el, area)) {
          el.text = prev;
          ta.value = prev;
          qs('[data-textmsg]', props).textContent = "Text doesn't fit the printable area. Reduce the size or add a line break.";
        }
        renderStage();
        updateCm();
      });
      ta.addEventListener('change', () => before && commit(before));
      qs('[data-font]', props).addEventListener('change', (e) => change(() => (el.font = e.target.value)));
      props.querySelectorAll('[data-tc]').forEach((b) => b.addEventListener('click', () => change(() => (el.color = b.dataset.tc))));
      qs('[data-tcolor]', props).addEventListener('change', (e) => change(() => (el.color = e.target.value)));
      qs('[data-size]', props).addEventListener('change', (e) => {
        let v = Math.round(+e.target.value || MIN_PT);
        const msg = qs('[data-sizemsg]', props);
        msg.textContent = '';
        if (v < MIN_PT) {
          v = MIN_PT; // FR-20 / AF3
          msg.textContent = 'Minimum text size is 6 pt';
        }
        change(() => (el.size = v), () => (msg.textContent = 'That size does not fit the printable area.'));
        e.target.value = el.size;
      });
    } else {
      const maxScale = Math.min(area.w / el.baseW, area.h / el.baseH);
      const pct = Math.round(((el.w / el.baseW) / maxScale) * 100);
      props.innerHTML = `<h2 class="label-caps">${el.type === 'patch' ? 'Patch' : 'Image'}</h2>
        <div style="background:var(--surface-container);padding:12px;margin-bottom:16px;display:grid;place-items:center"><img src="${esc(el.src)}" alt="" style="max-height:90px"/></div>
        <p class="body-sm">${esc(el.name || 'Uploaded image')}</p>
        <label class="field"><span class="label-caps">Size <span class="muted" data-pctv>${pct}%</span></span><input class="range" type="range" min="8" max="100" value="${clamp(pct, 8, 100)}" data-scale/></label>
        ${common}`;
      let before = null;
      const sc = qs('[data-scale]', props);
      sc.addEventListener('pointerdown', () => (before = snapshot()));
      sc.addEventListener('focus', () => (before = snapshot()));
      sc.addEventListener('input', () => {
        const s = (sc.value / 100) * maxScale;
        const prev = { w: el.w, h: el.h, x: el.x, y: el.y };
        el.w = el.baseW * s;
        el.h = el.baseH * s;
        if (!fitInside(el, area)) Object.assign(el, prev);
        qs('[data-pctv]', props).textContent = `${sc.value}%`;
        renderStage();
        updateCm();
      });
      sc.addEventListener('change', () => before && commit(before));
    }
    const rot = qs('[data-rot]', props);
    let rb = null;
    rot.addEventListener('pointerdown', () => (rb = snapshot()));
    rot.addEventListener('focus', () => (rb = snapshot()));
    rot.addEventListener('input', () => {
      const prev = el.rot;
      el.rot = +rot.value;
      if (!fitInside(el, area)) el.rot = prev;
      qs('[data-rotv]', props).textContent = `${Math.round(el.rot)}°`;
      renderStage();
      updateCm();
    });
    rot.addEventListener('change', () => rb && commit(rb));
    qs('[data-del]', props).addEventListener('click', del);
  }
  function updateCm() {
    const el = sel();
    const n = qs('[data-cm]', props);
    if (el && n) {
      const cm = elementCm(el, areaOf(el));
      n.textContent = `${cm.w.toFixed(1)} × ${cm.h.toFixed(1)} cm`;
    }
  }
  const label = (e) => (e.type === 'text' ? `“${e.text.split('\n')[0].slice(0, 18) || ' '}”` : e.name || 'Image');
  function renderAll() {
    renderStage();
    renderTools();
    renderProps();
  }

  /** Apply a property change, keep it inside the area (nudging if needed), else revert. */
  function change(fn, onFail) {
    const el = sel();
    const before = snapshot();
    const prev = { ...el };
    fn();
    if (!fitInside(el, areaOf(el))) {
      Object.assign(el, prev);
      onFail?.();
    }
    renderStage();
    commit(before);
    renderProps();
  }
  /** Try to keep an element inside its area by moving its centre; false if it simply can't fit. */
  function fitInside(el, area) {
    if (insideArea(el, area)) return true;
    const pts = [el.x, el.y];
    const { w, h } = elSize(el);
    const r = (el.rot * Math.PI) / 180;
    const bw = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r));
    const bh = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r));
    if (bw > area.w + 0.5 || bh > area.h + 0.5) return false;
    el.x = clamp(el.x, area.x + bw / 2, area.x + area.w - bw / 2);
    el.y = clamp(el.y, area.y + bh / 2, area.y + area.h - bh / 2);
    if (insideArea(el, area)) return true;
    [el.x, el.y] = pts;
    return false;
  }

  function select(id) {
    selectedId = id;
    const el = sel();
    if (el && el.areaId !== activeArea) activeArea = el.areaId;
    renderAll();
  }
  function add(el) {
    const before = snapshot();
    design.elements.push(el);
    if (!fitInside(el, curArea())) {
      design.elements.pop();
      toast('This element is too large for the printable area.', 'error');
      return;
    }
    selectedId = el.id;
    renderStage();
    commit(before);
    renderProps();
  }
  function del() {
    if (!selectedId) return;
    const before = snapshot();
    design.elements = els().filter((e) => e.id !== selectedId);
    selectedId = null;
    commit(before);
    renderAll();
  }

  // ---------- tools ----------
  function addText() {
    const a = curArea();
    const dark = ['black', 'navy', 'olive', 'burgundy'].includes(design.color);
    const el = { id: uid('el'), type: 'text', view: a.view, areaId: a.id, x: a.x + a.w / 2, y: a.y + a.h / 2, rot: 0, text: 'Your text', font: 'Inter', color: dark ? '#ffffff' : '#000000', size: 18 };
    while (!insideArea(el, a) && el.size > MIN_PT) el.size -= 1;
    add(el);
    setTimeout(() => {
      const ta = qs('[data-text]', props);
      ta?.focus();
      ta?.select();
    }, 30);
  }
  async function onFile(file) {
    fileInput.value = '';
    if (!file) return;
    const okType = ['image/png', 'image/jpeg'].includes(file.type) && /\.(png|jpe?g)$/i.test(file.name);
    if (!okType || file.size > MAX_UPLOAD) {
      await modal({ title: 'File not accepted', body: '<p class="body-sm">Only PNG or JPG files up to 10 MB are allowed.</p>', actions: [{ label: 'Choose another file', value: 'retry', kind: 'primary' }, { label: 'Close', value: null }] }).then((v) => v === 'retry' && fileInput.click());
      return;
    }
    toast('Uploading image…', 'info', 1200);
    try {
      const raw = await readFileAsDataURL(file);
      const { src, width, height } = await downscaleImage(raw, 700, file.type === 'image/png' ? 'image/png' : 'image/jpeg');
      const a = curArea();
      const s = Math.min((a.w * 0.6) / width, (a.h * 0.6) / height);
      add({ id: uid('el'), type: 'image', view: a.view, areaId: a.id, x: a.x + a.w / 2, y: a.y + a.h / 2, rot: 0, w: width * s, h: height * s, baseW: width, baseH: height, src, name: file.name });
    } catch {
      const v = await modal({ title: 'Upload failed', body: '<p class="body-sm">Upload failed. Please try again.</p>', actions: [{ label: 'Cancel', value: null }, { label: 'Try again', value: 'retry', kind: 'primary' }] });
      if (v === 'retry') fileInput.click();
    }
  }
  async function addPatch() {
    const id = await modal({
      title: 'Patch library',
      wide: false,
      body: `<div class="patch-grid">${patches.map((p) => `<button data-patch="${p.id}"><img src="${esc(p.src)}" alt=""/><span>${esc(p.name)}</span></button>`).join('')}</div>`,
      actions: [{ label: 'Cancel', value: null }],
      onMount: (panel, close) => panel.querySelectorAll('[data-patch]').forEach((b) => b.addEventListener('click', () => close(b.dataset.patch))),
    });
    const p = patches.find((x) => x.id === id);
    if (!p) return;
    const a = curArea();
    const s = Math.min(a.w, a.h) * 0.45;
    add({ id: uid('el'), type: 'patch', view: a.view, areaId: a.id, patchId: p.id, x: a.x + a.w / 2, y: a.y + a.h / 2, rot: 0, w: s, h: s, baseW: 100, baseH: 100, src: p.src, name: p.name });
  }

  main.querySelectorAll('[data-tool]').forEach((b) =>
    b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (t === 'text') addText();
      if (t === 'image') fileInput.click();
      if (t === 'patch') addPatch();
      if (t === 'delete') del();
      if (t === 'undo') undo();
      if (t === 'redo') redo();
      if (t === 'preview') goPreview();
    })
  );
  fileInput.addEventListener('change', () => onFile(fileInput.files[0]));
  main.querySelectorAll('[data-area]').forEach((b) =>
    b.addEventListener('click', () => {
      activeArea = b.dataset.area;
      selectedId = null;
      renderAll();
    })
  );
  const goPreview = () => {
    persist();
    navigate('#/preview'); // FR-27: allowed even with no elements
  };
  qs('[data-preview]', main).addEventListener('click', goPreview);

  // ---------- direct manipulation on the canvas ----------
  let drag = null;
  const toSvg = (svg, e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  };
  stage.addEventListener('pointerdown', (e) => {
    const svg = qs('svg', stage);
    if (!svg) return;
    const handle = e.target.closest('[data-handle]');
    const g = e.target.closest('.el');
    const areaG = e.target.closest('[data-area]');
    if (!g) {
      if (areaG && areaG.dataset.area !== activeArea) activeArea = areaG.dataset.area;
      if (selectedId || areaG) {
        selectedId = null;
        renderAll();
      }
      return;
    }
    e.preventDefault();
    if (g.dataset.id !== selectedId) select(g.dataset.id);
    const el = sel();
    const svg2 = qs('svg', stage);
    try { svg2.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
    const p = toSvg(svg2, e);
    drag = {
      mode: handle?.dataset.handle || 'move',
      svg: svg2,
      before: snapshot(),
      start: p,
      orig: { ...el },
      lastValid: { x: el.x, y: el.y, w: el.w, h: el.h, size: el.size, rot: el.rot },
      dist0: Math.hypot(p.x - el.x, p.y - el.y) || 1,
      warnedMin: false,
    };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const el = sel();
    const p = toSvg(drag.svg, e);
    if (drag.mode === 'move') {
      el.x = drag.orig.x + (p.x - drag.start.x);
      el.y = drag.orig.y + (p.y - drag.start.y);
    } else if (drag.mode === 'resize') {
      const f = Math.max(0.05, Math.hypot(p.x - el.x, p.y - el.y) / drag.dist0);
      if (el.type === 'text') {
        const s = Math.round(drag.orig.size * f);
        if (s < MIN_PT && !drag.warnedMin) {
          toast('Minimum text size is 6 pt');
          drag.warnedMin = true;
        }
        el.size = Math.max(MIN_PT, s);
      } else {
        el.w = Math.max(8, drag.orig.w * f);
        el.h = Math.max(8, drag.orig.h * f);
      }
    } else if (drag.mode === 'rotate') {
      let a = (Math.atan2(p.y - el.y, p.x - el.x) * 180) / Math.PI + 90;
      if (a > 180) a -= 360;
      for (const snap of [-180, -90, 0, 90, 180]) if (Math.abs(a - snap) < 4) a = snap;
      el.rot = a;
    }
    // Resizing/rotating is constrained live; moving may go outside and snaps back on release (FR-24).
    if (drag.mode !== 'move') {
      if (!insideArea(el, areaOf(el))) Object.assign(el, drag.lastValid);
      else drag.lastValid = { x: el.x, y: el.y, w: el.w, h: el.h, size: el.size, rot: el.rot };
    }
    const node = stage.querySelector(`.el[data-id="${el.id}"]`);
    if (node) node.outerHTML = elementSVG(el, true);
    stage.querySelector('.area-active rect')?.setAttribute('stroke-opacity', insideArea(el, areaOf(el)) ? '0.9' : '0.25');
  });
  const endDrag = () => {
    if (!drag) return;
    const el = sel();
    if (el && !insideArea(el, areaOf(el))) {
      Object.assign(el, drag.lastValid); // AF4: return to last valid position
      toast('Elements must stay inside the printable area.');
    }
    const before = drag.before;
    drag = null;
    renderStage();
    commit(before);
    renderProps();
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  const onKey = (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
    } else if (mod && e.key.toLowerCase() === 'y' && !typing) {
      e.preventDefault();
      redo();
    } else if (typing || document.querySelector('.modal-backdrop')) return;
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
      e.preventDefault();
      del();
    } else if (e.key.toLowerCase() === 't' && !mod) addText();
    else if (e.key === 'Escape' && selectedId) select(null);
    else if (e.key.startsWith('Arrow') && selectedId) {
      e.preventDefault();
      const el = sel();
      const d = e.shiftKey ? 10 : 1;
      const before = snapshot();
      const prev = { x: el.x, y: el.y };
      if (e.key === 'ArrowLeft') el.x -= d;
      if (e.key === 'ArrowRight') el.x += d;
      if (e.key === 'ArrowUp') el.y -= d;
      if (e.key === 'ArrowDown') el.y += d;
      if (!insideArea(el, areaOf(el))) Object.assign(el, prev);
      renderStage();
      commit(before);
    }
  };
  document.addEventListener('keydown', onKey);

  renderAll();
  if (!els().length) toast(`Tip: choose a printable area, then add text, an image or a patch.`, 'info', 4000);

  return {
    cleanup() {
      document.removeEventListener('keydown', onKey);
    },
    // FR-28 / AF5: warn before the unsaved design is discarded.
    canLeave(target) {
      if (['/preview', '/customise', '/auth'].includes(target.path)) return true;
      if (!els().length) {
        Design.clear();
        return true;
      }
      return confirmDialog('Leave the design tool?', 'Your design has not been saved and will be lost.', 'Discard design', true, 'Keep editing').then((ok) => {
        if (ok) Design.clear();
        return ok;
      });
    },
  };
}
