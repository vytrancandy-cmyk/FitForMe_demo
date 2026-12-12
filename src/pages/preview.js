// 3.6 3D Preview (UC-04) & Live Camera Try-On (UC-05, extends UC-04).
import { shell } from '../layout.js';
import { esc, fmtVND, qs, clamp } from '../core/util.js';
import { toast, errorState, spinner, arrow } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Design, PendingAdd, session, refreshUser } from '../core/state.js';
import { garmentSVG, colourById, printAreas, elementCm, designSurcharge, ELEMENT_PRICE, TYPES } from '../garments.js';
import { TryOn, askConsent, cameraErrorMessage } from './tryon.js';
import * as api from '../services/backend.js';

const LIGHTS = {
  Bright: { amb: 0.8, dif: 0.35, overlay: 'radial-gradient(circle at 30% 15%, rgba(255,248,225,.45), rgba(255,255,255,0) 60%)', bg: '#f6f4ef', label: 'Bright (daylight)' },
  Normal: { amb: 0.68, dif: 0.34, overlay: 'none', bg: '#eeeeee', label: 'Normal (indoor)' },
  Dim: { amb: 0.4, dif: 0.22, overlay: 'linear-gradient(180deg, rgba(25,30,60,.28), rgba(5,8,25,.5))', bg: '#bfc0c4', label: 'Dim (evening)' },
};
const VIEWS = { Front: 0, Right: -90, Back: 180, Left: 90 };
const DEPTH = 40;
const SIDE_SCALE = 0.55; // side silhouettes are compressed to sit within the front–back depth

export async function previewPage({ root, isStale }) {
  const design = Design.get();
  if (!design) {
    const main = shell(root, { title: 'Preview' });
    main.innerHTML = `<div class="container" style="padding-top:64px"><div class="state-box"><p class="headline-md">No design to preview</p><a class="btn" href="#/shop">Browse catalogue ${arrow}</a></div></div>`;
    return;
  }
  let tryon = null;
  const page = {
    cleanup() {
      tryon?.stop(); // FR-45: leaving the page releases the camera
      tryon = null;
      window.removeEventListener('pagehide', onHide);
    },
  };
  const onHide = () => page.cleanup();
  window.addEventListener('pagehide', onHide);

  const main = shell(root, { header: 'preview', footer: 'minimal', title: '3D preview', headerOpts: { back: { href: '#/customise', label: 'Back to edit' }, title: '3D Preview' } });

  async function load() {
    main.innerHTML = spinner('Rendering 3D preview');
    try {
      const garment = await api.getGarment(design.garmentId);
      if (isStale()) return;
      render(garment);
    } catch {
      if (isStale()) return;
      main.innerHTML = `<div class="container" style="padding-top:64px">${errorState('The preview could not be loaded. Please try again.')}</div>`; // FR-36
      qs('[data-retry]', main).addEventListener('click', load);
    }
  }

  function render(garment) {
    const st = { rot: 0, tilt: 0, zoom: 1, light: 'Normal', mode: '3d' };
    const areas = printAreas(garment);
    const inStockSizes = garment.sizes.filter((s) => (garment.stock[`${s}|${design.color}`] ?? 0) > 0);
    if (!inStockSizes.includes(design.size) && inStockSizes.length) {
      toast(`${design.size} is no longer in stock. Choose another size.`, 'error');
    }
    const price = () => garment.price + designSurcharge(design.elements);

    main.innerHTML = `<div class="preview-layout">
      <section class="viewport" data-vp aria-label="Preview"></section>
      <aside class="side-panel" data-side></aside></div>`;
    const vp = qs('[data-vp]', main);
    const side = qs('[data-side]', main);

    // ---------- 3D viewport ----------
    function draw3d() {
      const face = (view, tf, mirror = false) => `<div class="face" data-face="${view}${mirror ? '-r' : ''}" style="transform:${tf}">${garmentSVG({ garment, color: design.color, view, elements: design.elements, mirror })}</div>`;
      vp.innerHTML = `
        <div class="vp-top">
          <div class="seg" role="group" aria-label="View">${Object.keys(VIEWS).map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>
          <div class="seg" role="group" aria-label="Lighting">${Object.keys(LIGHTS).map((l) => `<button data-l="${l}" title="${LIGHTS[l].label}">${l}</button>`).join('')}</div>
        </div>
        <div class="stage3d" data-s3 tabindex="0" aria-label="3D garment. Drag to rotate, scroll to zoom, arrow keys rotate and tilt.">
          <div class="obj3d" data-obj>
            ${face('front', `translateZ(${DEPTH}px)`)}
            ${face('back', `rotateY(180deg) translateZ(${DEPTH}px)`)}
            ${face('side', `rotateY(90deg) scaleX(${SIDE_SCALE})`)}
            ${face('side', `rotateY(-90deg) scaleX(${SIDE_SCALE})`, true)}
          </div>
          <div class="light-overlay" data-lo></div>
        </div>
        <div class="vp-bottom">
          <span class="readout tabular" data-readout></span>
          <div class="zoom-ctl"><button class="icon-btn" data-z="-0.25" aria-label="Zoom out">−</button>
            <label class="sr-only" for="zoom">Zoom</label><input id="zoom" class="range" type="range" min="1" max="3" step="0.05" data-zoom/>
            <button class="icon-btn" data-z="0.25" aria-label="Zoom in">+</button><span class="label-micro tabular" data-zv></span></div>
        </div>`;
      const s3 = qs('[data-s3]', vp);
      const obj = qs('[data-obj]', vp);
      const apply = (animate = false) => {
        obj.classList.toggle('animate', animate);
        obj.style.transform = `scale(${st.zoom}) rotateX(${-st.tilt}deg) rotateY(${st.rot}deg)`;
        // Simple directional shading per face (light from the front-left).
        const L = LIGHTS[st.light];
        const normals = { front: 0, back: 180, side: 90, 'side-r': -90 };
        vp.querySelectorAll('[data-face]').forEach((f) => {
          const a = ((normals[f.dataset.face] + st.rot + 20) * Math.PI) / 180;
          f.style.filter = `brightness(${(L.amb + L.dif * Math.max(0, Math.cos(a))).toFixed(3)})`;
        });
        const lo = qs('[data-lo]', vp);
        lo.style.background = L.overlay;
        vp.style.background = L.bg;
        const norm = ((Math.round(st.rot) % 360) + 360) % 360;
        qs('[data-readout]', vp).textContent = `Rotation ${norm}° · Tilt ${Math.round(st.tilt)}° · ${st.light}`;
        qs('[data-zoom]', vp).value = st.zoom;
        qs('[data-zv]', vp).textContent = `${st.zoom.toFixed(1)}×`;
        vp.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(((VIEWS[b.dataset.v] % 360) + 360) % 360 === norm && Math.round(st.tilt) === 0)));
        vp.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === st.light)));
      };
      apply();
      vp.querySelectorAll('[data-v]').forEach((b) =>
        b.addEventListener('click', () => {
          // shortest path to the target angle
          const target = VIEWS[b.dataset.v];
          const delta = ((((target - st.rot) % 360) + 540) % 360) - 180;
          st.rot += delta;
          st.tilt = 0;
          apply(true);
        })
      );
      vp.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => ((st.light = b.dataset.l), apply())));
      vp.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => ((st.zoom = clamp(st.zoom + +b.dataset.z, 1, 3)), apply(true))));
      qs('[data-zoom]', vp).addEventListener('input', (e) => ((st.zoom = +e.target.value), apply()));
      let drag = null;
      s3.addEventListener('pointerdown', (e) => {
        drag = { x: e.clientX, y: e.clientY, rot: st.rot, tilt: st.tilt };
        try { s3.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
      });
      s3.addEventListener('pointermove', (e) => {
        if (!drag) return;
        st.rot = drag.rot + (e.clientX - drag.x) * 0.5; // FR-30: 360° horizontal
        st.tilt = clamp(drag.tilt - (e.clientY - drag.y) * 0.3, -45, 45); // up to 45° tilt
        apply();
      });
      const up = () => (drag = null);
      s3.addEventListener('pointerup', up);
      s3.addEventListener('pointercancel', up);
      s3.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          st.zoom = clamp(st.zoom - e.deltaY * 0.002, 1, 3);
          apply();
        },
        { passive: false }
      );
      s3.addEventListener('keydown', (e) => {
        const k = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
        if (!k) return;
        e.preventDefault();
        st.rot += k[0];
        st.tilt = clamp(st.tilt + k[1], -45, 45);
        apply(true);
      });
    }

    // ---------- side panel ----------
    const dimsTable = () =>
      design.elements.length
        ? `<table class="dims"><thead><tr><th>Element</th><th>Area</th><th>W × H (cm)</th></tr></thead><tbody>${design.elements
            .map((e) => {
              const a = areas.find((x) => x.id === e.areaId) || areas[0];
              const cm = elementCm(e, a);
              return `<tr><td>${e.type === 'text' ? `Text “${esc(e.text.split('\n')[0].slice(0, 14))}”` : esc(e.name || e.type)}</td><td class="muted">${esc(a.label)}</td><td class="tabular">${cm.w.toFixed(1)} × ${cm.h.toFixed(1)}</td></tr>`;
            })
            .join('')}</tbody></table>`
        : '<p class="body-sm muted">Plain garment — no design elements added.</p>';

    const sizeChips = () =>
      `<div class="chips" role="group" aria-label="Size">${garment.sizes
        .map((s) => {
          const ok = inStockSizes.includes(s);
          return `<button class="chip ${ok ? '' : 'oos'}" data-size="${s}" aria-pressed="${s === design.size}" ${ok ? '' : 'disabled aria-label="' + s + ', out of stock"'}>${s}</button>`;
        })
        .join('')}</div>`;

    function drawSide() {
      const tryMode = st.mode === 'tryon';
      side.innerHTML = `
        <div><div class="label-caps muted">${tryMode ? 'Live try-on' : TYPES[garment.type].label}</div><h1 class="headline-lg" style="margin-top:8px">${esc(garment.name)}</h1>
          <div class="body-sm muted" style="margin-top:6px">${colourById(design.color).name} · Size ${esc(design.size)}</div></div>
        <div><div class="label-caps field-label">Size</div>${sizeChips()}${tryMode ? '<p class="body-sm muted" style="margin-top:8px">Switch sizes to compare how the garment looks.</p>' : ''}</div>
        ${
          tryMode
            ? `<div class="dev-panel" aria-label="Simulation controls"><div class="label-micro muted">Simulated AR SDK · test switches</div>
                <label class="check"><input type="checkbox" data-sim="lost"/> Simulate tracking loss</label>
                <label class="check"><input type="checkbox" data-sim="lowLight"/> Simulate low light</label>
                <label class="check"><input type="checkbox" data-sim="lowFps"/> Simulate slow device (&lt;15 fps)</label></div>
               <div data-lowfps hidden class="form-error">Try-on is running slowly on this device. <button class="link-btn" data-back2>Back to preview</button></div>`
            : `<div><div class="label-caps field-label">Printed dimensions</div>${dimsTable()}</div>`
        }
        <div><div class="price-lines"><div><span>Base garment</span><span>${fmtVND(garment.price)}</span></div>
          ${['text', 'image', 'patch'].map((t) => { const n = design.elements.filter((e) => e.type === t).length; return n ? `<div><span>${n} × ${t}</span><span>${fmtVND(n * ELEMENT_PRICE[t])}</span></div>` : ''; }).join('')}</div>
          <div class="row-between" style="margin-top:10px"><span class="label-caps">Total</span><span class="price-big tabular">${fmtVND(price())}</span></div></div>
        <div class="actions-col">
          ${tryMode ? '<button class="btn btn-outline" data-backprev>← Back to preview</button>' : `<button class="btn btn-outline" data-try>Try on with camera</button>`}
          <button class="btn" data-add ${inStockSizes.includes(design.size) ? '' : 'disabled'}>Add to cart ${arrow}</button>
          ${tryMode ? '' : '<a class="btn-text" href="#/customise" style="justify-content:center;margin-top:6px">← Back to edit</a>'}
          <span class="body-sm" data-added aria-live="polite"></span>
        </div>`;
      side.querySelectorAll('[data-size]').forEach((b) =>
        b.addEventListener('click', () => {
          design.size = b.dataset.size;
          Design.set(design);
          tryon?.setSize(design.size);
          drawSide();
        })
      );
      qs('[data-try]', side)?.addEventListener('click', startTry);
      qs('[data-backprev]', side)?.addEventListener('click', () => endTry());
      qs('[data-back2]', side)?.addEventListener('click', () => endTry());
      side.querySelectorAll('[data-sim]').forEach((c) => {
        c.checked = !!tryon?.sim[c.dataset.sim];
        c.addEventListener('change', () => tryon?.setSim(c.dataset.sim, c.checked));
      });
      qs('[data-add]', side).addEventListener('click', addToCart);
    }

    // ---------- try-on ----------
    async function startTry() {
      const choice = await askConsent();
      if (choice !== 'camera' && choice !== 'demo') {
        toast('Try-on cancelled. Your preview is unchanged.'); // AC-32
        return;
      }
      st.mode = 'tryon';
      tryon = new TryOn(vp, {
        garment,
        design,
        mode: choice,
        onStatus: (s) => {
          const lf = qs('[data-lowfps]', side);
          if (lf) lf.hidden = !s.lowFps;
        },
      });
      drawSide();
      try {
        await tryon.start();
      } catch (err) {
        tryon?.stop();
        tryon = null;
        endTry(false);
        toast(cameraErrorMessage(err), 'error', 6000); // AC-37 / FR-44
      }
    }
    function endTry(notify = true) {
      tryon?.stop();
      tryon = null;
      st.mode = '3d';
      draw3d();
      drawSide();
      if (notify) toast('Camera turned off.');
    }

    // ---------- add to cart ----------
    async function addToCart() {
      const btn = qs('[data-add]', side);
      tryon?.stop(); // FR-45: release camera on Add to cart
      const wasTry = !!tryon;
      tryon = null;
      if (wasTry) {
        st.mode = '3d';
        draw3d();
        drawSide();
      }
      refreshUser();
      if (!session.user) {
        // FR-35 / FR-46: keep design & size through sign-in or registration.
        PendingAdd.set({ garmentId: garment.id, name: garment.name, garmentSnapshot: { type: garment.type, printAreas: garment.printAreas }, size: design.size, color: design.color, design: { elements: design.elements }, returnTo: '#/preview' });
        toast('Sign in or register to add this design to your cart.');
        navigate('#/auth?tab=login&next=/preview');
        return;
      }
      btn.disabled = true;
      try {
        await api.addToCart({ garmentId: garment.id, size: design.size, color: design.color, design: { elements: design.elements } });
        qs('[data-added]', side).innerHTML = 'Added to cart. <a class="link-btn" href="#/cart">View cart</a>';
        toast('Added to cart', 'success');
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        if (qs('[data-add]', side)) qs('[data-add]', side).disabled = false;
      }
    }

    draw3d();
    drawSide();

    // Returning from sign-in with a pending "Add to cart": add exactly once (AC-07, AC-39).
    const pending = PendingAdd.get();
    if (pending && session.user) {
      PendingAdd.clear();
      api
        .addToCart({ garmentId: pending.garmentId, size: pending.size, color: pending.color, design: pending.design })
        .then(() => {
          qs('[data-added]', side).innerHTML = 'Added to cart. <a class="link-btn" href="#/cart">View cart</a>';
          toast('Added to cart', 'success');
        })
        .catch((e) => toast(e.message, 'error'));
    }
  }

  load();
  return page;
}
