// Small shared helpers: escaping, formatting (NFR-14: VND, DD/MM/YYYY, UTC+7), storage.

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const vnd = new Intl.NumberFormat('vi-VN');
export const fmtVND = (n) => `${vnd.format(Math.round(n || 0))} ₫`;

const TZ = 'Asia/Ho_Chi_Minh';
const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
export const fmtDate = (ts) => (ts ? dateFmt.format(new Date(ts)) : '–');
export const fmtTime = (ts) => (ts ? timeFmt.format(new Date(ts)) : '–');
export const fmtDateTime = (ts) => (ts ? `${fmtDate(ts)} ${fmtTime(ts)}` : '–');
/** YYYY-MM-DD in Vietnam time, for comparing with <input type=date>. */
export const isoDayVN = (ts) => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts));
  return p;
};

export const uid = (prefix = 'id') => `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-3)}`;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Simulated network latency for the in-browser "server" and mock services. */
export const latency = (min = 120, max = 380) => sleep(min + Math.random() * (max - min));

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function load(key, fallback, store = localStorage) {
  try {
    const raw = store.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value, store = localStorage) {
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('[FitForMe] Storage write failed (quota?)', key, e);
    return false;
  }
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Read a File as a data URL. Rejects on read error (simulated "upload interrupted"). */
export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error('read failed'));
    r.onabort = () => reject(new Error('aborted'));
    r.readAsDataURL(file);
  });
}

/**
 * Downscale an image data URL so it fits in browser storage (the "server" here is localStorage).
 * Returns { src, width, height } of the stored image.
 */
export function downscaleImage(dataUrl, maxSide = 700, mime = 'image/png') {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      resolve({ src: c.toDataURL(mime, 0.86), width: w, height: h });
    };
    img.onerror = () => reject(new Error('decode failed'));
    img.src = dataUrl;
  });
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
