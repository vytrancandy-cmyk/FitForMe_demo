// Live Camera Try-On controller (UC-05). Uses the simulated AR SDK in services/arEngine.js.
import { esc } from '../core/util.js';
import { modal } from '../core/ui.js';
import { garmentSVG, TYPES, SIZE_SCALE } from '../garments.js';
import { ArTracker, openCamera, stopStream, createDemoFeed } from '../services/arEngine.js';

const LOST_MS = 2000; // FR-43
const MIN_FPS = 15; // FR-41
const LOW_FPS_MS = 5000; // AF5

/** Step 2 of UC-05: explain on-device processing and ask for consent (FR-38, C-01). */
export function askConsent() {
  return modal({
    title: 'Try on with your camera',
    body: `<p class="body-sm">We'll show your design on your body using your device camera.</p>
      <ul class="body-sm" style="padding-left:18px;margin:12px 0">
        <li><strong>On-device only.</strong> Camera frames are processed on this device and are never recorded, stored or uploaded.</li>
        <li>The camera turns off as soon as you leave try-on.</li>
        <li>This is a visual preview only. Actual fit may differ.</li>
      </ul>
      <p class="body-sm muted">After you agree, your browser will ask for camera permission. No camera? Use the demo mannequin to see how try-on works.</p>`,
    actions: [
      { label: 'No thanks', value: 'decline' },
      { label: 'Use demo mannequin', value: 'demo' },
      { label: 'Agree & turn on camera', value: 'camera', kind: 'primary' },
    ],
  });
}

export function cameraErrorMessage(err) {
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. You can allow camera access in your browser settings and try again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
      return 'Your camera is being used by another app. Close it and try again.';
    case 'NotSupportedError':
      return 'Live try-on is not supported in this browser or connection (it requires HTTPS).';
    default:
      return 'The camera or AR system could not start.';
  }
}

export class TryOn {
  /**
   * @param {HTMLElement} container
   * @param {{garment:object, design:object, mode:'camera'|'demo', onStatus:(s:object)=>void}} o
   */
  constructor(container, { garment, design, mode, onStatus }) {
    Object.assign(this, { container, garment, design, mode, onStatus });
    this.track = TYPES[garment.type].track;
    this.tracker = new ArTracker(this.track);
    this.sim = { lost: false, lowLight: false, lowFps: false };
    this.size = design.size;
    this.raf = 0;
    this.stream = null;
    this.demo = null;
    this.lostSince = null;
    this.started = false; // overlay starts once areas are first tracked (FR-39)
    this.fps = 0;
    this.frames = 0;
    this.fpsWindow = performance.now();
    this.lowFpsSince = null;
    this.lastFrame = 0;
  }

  async start() {
    const { garment, design } = this;
    this.container.innerHTML = `<div class="tryon" data-tryon>
      <div class="tryon-top"><span class="pill" data-trk><span class="dot"></span>Starting camera…</span><span class="pill" data-fps>— fps</span></div>
      <div class="guide-band" data-band style="top:${this.track.top * 100}%;height:${(this.track.bottom - this.track.top) * 100}%"><span>Keep ${esc(this.track.text)} in view</span></div>
      <div class="overlay" data-ov style="opacity:0">${garmentSVG({ garment, color: design.color, view: 'front', elements: design.elements, label: 'Garment overlay' })}</div>
      <div class="tryon-msg" data-msg hidden></div>
      <div class="fit-notice" role="note">Preview only. Actual fit may differ.</div>
    </div>`;
    this.root = this.container.querySelector('[data-tryon]');
    this.ov = this.root.querySelector('[data-ov]');
    this.msg = this.root.querySelector('[data-msg]');
    if (this.mode === 'camera') {
      this.stream = await openCamera(); // throws on denial/failure → caller returns to preview
      const v = document.createElement('video');
      v.playsInline = true;
      v.muted = true;
      v.autoplay = true;
      v.srcObject = this.stream;
      v.setAttribute('aria-label', 'Live camera view (mirrored)');
      this.root.prepend(v);
      this.source = v;
      await v.play().catch(() => {});
    } else {
      this.demo = createDemoFeed();
      this.demo.canvas.className = 'feed';
      this.demo.canvas.setAttribute('aria-label', 'Demo mannequin feed');
      this.root.prepend(this.demo.canvas);
      this.source = this.demo.canvas;
    }
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  setSize(size) {
    this.size = size; // FR-42: applied on the next frame (≪ 1 s)
  }
  setSim(key, value) {
    this.sim[key] = value;
    if (key === 'lowLight') this.demo?.setDim(value ? 0.2 : 1);
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (this.sim.lowFps && now - this.lastFrame < 100) return; // simulated slow device (~10 fps)
    this.lastFrame = now;
    const r = this.tracker.analyse(this.source, { forceLost: this.sim.lost, forceLowLight: this.sim.lowLight && this.mode === 'camera' });
    const W = this.root.clientWidth;
    const H = this.root.clientHeight;

    // Tracking state
    if (r.tracked) {
      this.lostSince = null;
      this.started = true;
    } else if (this.lostSince == null) this.lostSince = now;
    const lostLong = !r.tracked && (!this.started || now - this.lostSince > LOST_MS);
    if (lostLong) {
      this.ov.style.opacity = '0';
      this.msg.hidden = false;
      this.msg.innerHTML = r.lowLight
        ? '<div class="label-caps">Too dark</div><p class="body-sm" style="margin-top:6px">Move to a brighter place or turn on a light so we can track you.</p>'
        : `<div class="label-caps">${this.started ? 'Tracking lost' : 'Finding you…'}</div><p class="body-sm" style="margin-top:6px">Step back and keep your <strong>${esc(this.track.text)}</strong> inside the frame.</p>`;
    } else {
      this.msg.hidden = true;
      if (this.started) this.ov.style.opacity = '1';
      // Place garment over the tracked band, mirrored to match the selfie view.
      const bandH = (this.track.bottom - this.track.top) * H;
      const sizeK = SIZE_SCALE[this.size] || 1;
      const widthK = Math.min(1.15, Math.max(0.85, r.width / 0.45));
      const h = (bandH / 0.84) * (0.96 + (sizeK - 1) * 0.5);
      const w = h * 0.8 * sizeK * widthK;
      const cx = (1 - r.cx) * W;
      const top = this.track.top * H - h * 0.11;
      this.ov.style.width = `${w}px`;
      this.ov.style.height = `${h}px`;
      this.ov.style.transform = `translate(${cx - w / 2}px, ${top}px)`;
    }

    // Frame-rate monitor (FR-41 / AF5)
    this.frames++;
    if (now - this.fpsWindow >= 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsWindow));
      this.frames = 0;
      this.fpsWindow = now;
      if (this.fps < MIN_FPS) this.lowFpsSince ??= now;
      else this.lowFpsSince = null;
    }
    const lowFps = this.lowFpsSince != null && now - this.lowFpsSince >= LOW_FPS_MS;
    this.root.querySelector('[data-fps]').textContent = `${this.fps} fps`;
    const trk = this.root.querySelector('[data-trk]');
    const state = r.tracked ? 'Tracking' : lostLong ? (r.lowLight ? 'Low light' : 'Not tracked') : 'Re-acquiring…';
    trk.innerHTML = `<span class="dot ${r.tracked ? 'on' : 'off'}"></span>${state}`;
    this.onStatus?.({ tracked: r.tracked, lowLight: r.lowLight, fps: this.fps, lowFps });
  }

  /** Release the camera immediately (FR-45). Frames are never kept. */
  stop() {
    cancelAnimationFrame(this.raf);
    stopStream(this.stream);
    this.stream = null;
    if (this.source instanceof HTMLVideoElement) this.source.srcObject = null;
    this.demo?.stop();
    this.demo = null;
  }
}
