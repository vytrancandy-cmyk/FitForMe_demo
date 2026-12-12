// SIMULATED THIRD-PARTY: Live Camera / AR SDK (stands in for Snap Camera Kit Web SDK, C-07).
// All processing is on-device: frames are drawn to a small off-screen canvas, analysed, and
// discarded immediately. Nothing is recorded, stored or uploaded (FR-38, NFR-16).
//
// The "tracker" is a lightweight heuristic, not a real pose model: it measures edge energy inside
// the body band the garment needs (e.g. shoulders→hips) to decide whether a person is in view,
// estimates the body's horizontal centre and width from where that energy sits, and flags
// low light from average luminance.

const W = 64;
const H = 48;

export class ArTracker {
  /** @param {{top:number,bottom:number}} band vertical fraction of the frame the garment covers */
  constructor(band) {
    this.band = band;
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.smooth = null;
  }

  /**
   * @param {HTMLVideoElement|HTMLCanvasElement} source
   * @returns {{tracked:boolean, lowLight:boolean, cx:number, width:number, brightness:number}}
   */
  analyse(source, { forceLost = false, forceLowLight = false } = {}) {
    const ready = source instanceof HTMLVideoElement ? source.readyState >= 2 && source.videoWidth : source.width;
    if (!ready) return { tracked: false, lowLight: false, cx: 0.5, width: 0.4, brightness: 0 };
    this.ctx.drawImage(source, 0, 0, W, H);
    const { data } = this.ctx.getImageData(0, 0, W, H);
    const lum = new Float32Array(W * H);
    let sum = 0;
    for (let i = 0; i < W * H; i++) {
      const v = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      lum[i] = v;
      sum += v;
    }
    const brightness = forceLowLight ? 12 : sum / (W * H);
    const lowLight = brightness < 38;

    const y0 = Math.floor(this.band.top * H);
    const y1 = Math.min(H - 1, Math.ceil(this.band.bottom * H));
    const cols = new Float32Array(W);
    let energy = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < W - 1; x++) {
        const i = y * W + x;
        const g = Math.abs(lum[i] - lum[i + 1]) + Math.abs(lum[i] - lum[i + W]);
        cols[x] += g;
        energy += g;
      }
    }
    const density = energy / ((y1 - y0) * (W - 1));
    // Weighted centre + spread of columns carrying above-average edge energy.
    const mean = energy / W;
    let wsum = 0;
    let csum = 0;
    for (let x = 0; x < W; x++) {
      const w = Math.max(0, cols[x] - mean * 0.8);
      wsum += w;
      csum += w * x;
    }
    const cx = wsum ? csum / wsum / W : 0.5;
    let spread = 0;
    for (let x = 0; x < W; x++) {
      const w = Math.max(0, cols[x] - mean * 0.8);
      spread += w * (x / W - cx) ** 2;
    }
    const width = wsum ? Math.min(0.75, Math.max(0.25, Math.sqrt(spread / wsum) * 3.2)) : 0.4;
    const tracked = !forceLost && !lowLight && density > 4.5 && wsum > 0;

    const a = 0.25; // exponential smoothing for a steadier overlay
    this.smooth = this.smooth ? { cx: this.smooth.cx + (cx - this.smooth.cx) * a, width: this.smooth.width + (width - this.smooth.width) * a } : { cx, width };
    return { tracked, lowLight, brightness, ...this.smooth };
  }
}

/** Open the device camera. Throws a DOMException on denial / missing hardware. */
export async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    const e = new Error('Camera API unavailable (requires HTTPS or localhost and a supported browser).');
    e.name = 'NotSupportedError';
    throw e;
  }
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
}

export function stopStream(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

/**
 * Demo feed for devices without a camera: an animated mannequin rendered to a canvas.
 * The tracker analyses it exactly like a camera frame.
 */
export function createDemoFeed(width = 960, height = 720) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  let raf = 0;
  let dim = 1;
  const draw = (t) => {
    const sway = Math.sin(t / 1400) * width * 0.08;
    const bob = Math.sin(t / 700) * 4;
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, '#d9d6d0');
    g.addColorStop(1, '#bdb9b1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    // floor line
    ctx.fillStyle = '#a9a59d';
    ctx.fillRect(0, height * 0.97, width, height * 0.03);
    const cx = width / 2 + sway;
    ctx.fillStyle = '#7b6f66';
    ctx.strokeStyle = '#3d3531';
    ctx.lineWidth = 3;
    const u = height / 10; // body unit
    // head
    ctx.beginPath();
    ctx.ellipse(cx, u * 1.1 + bob, u * 0.55, u * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // neck + torso
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.2, u * 1.7 + bob);
    ctx.lineTo(cx + u * 0.2, u * 1.7 + bob);
    ctx.lineTo(cx + u * 1.25, u * 2.15 + bob);
    ctx.lineTo(cx + u * 1.05, u * 4.6 + bob);
    ctx.lineTo(cx + u * 0.95, u * 6.1);
    ctx.lineTo(cx - u * 0.95, u * 6.1);
    ctx.lineTo(cx - u * 1.05, u * 4.6 + bob);
    ctx.lineTo(cx - u * 1.25, u * 2.15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // arms
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * u * 1.2, u * 2.2 + bob);
      ctx.lineTo(cx + s * u * 1.75, u * 4.8 + bob);
      ctx.lineTo(cx + s * u * 1.45, u * 4.9 + bob);
      ctx.lineTo(cx + s * u * 1.0, u * 2.9 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // legs
      ctx.beginPath();
      ctx.moveTo(cx + s * u * 0.08, u * 6.0);
      ctx.lineTo(cx + s * u * 0.95, u * 6.0);
      ctx.lineTo(cx + s * u * 0.7, u * 9.6);
      ctx.lineTo(cx + s * u * 0.2, u * 9.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (dim < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - dim})`;
      ctx.fillRect(0, 0, width, height);
    }
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  return {
    canvas: c,
    setDim(v) {
      dim = v;
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}
