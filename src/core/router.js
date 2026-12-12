// Minimal hash router with leave-guards (used by the design tool, FR-28) and page cleanup
// (used by the try-on page to release the camera, FR-45).
import { hideHoverPreview } from './ui.js';

const routes = [];
let current = null; // { cleanup?, canLeave? }
let currentHash = '';
let skipGuard = false;
let renderToken = 0;

export function route(pattern, page) {
  routes.push({ pattern, page });
}

export function parseHash(hash = location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, q = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(q), hash: `#${raw}` };
}

export function navigate(hash, { force = false, replace = false } = {}) {
  if (force) skipGuard = true;
  if (replace) {
    history.replaceState(null, '', hash);
    onHashChange();
  } else if (location.hash === hash) {
    onHashChange();
  } else {
    location.hash = hash;
  }
}

export const currentRoute = () => parseHash();

async function onHashChange() {
  const next = location.hash || '#/';
  if (next !== '#/' && !next.startsWith('#/')) return; // in-page anchors
  if (current?.canLeave && !skipGuard && next !== currentHash) {
    const target = parseHash(next);
    const verdict = current.canLeave(target);
    if (verdict !== true) {
      history.replaceState(null, '', currentHash);
      const ok = await verdict;
      if (ok) navigate(target.hash, { force: true });
      return;
    }
  }
  skipGuard = false;
  render();
}

async function render() {
  const token = ++renderToken;
  try {
    current?.cleanup?.();
  } catch (e) {
    console.error(e);
  }
  current = null;
  hideHoverPreview();
  currentHash = location.hash || '#/';
  const { path, query } = parseHash();
  const root = document.getElementById('app');
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) {
      window.scrollTo(0, 0);
      const result = await r.page({ params: m.slice(1).map(decodeURIComponent), query, root, isStale: () => token !== renderToken });
      if (token === renderToken) current = result || null;
      else result?.cleanup?.();
      return;
    }
  }
}

export function startRouter() {
  window.addEventListener('hashchange', onHashChange);
  onHashChange();
}
