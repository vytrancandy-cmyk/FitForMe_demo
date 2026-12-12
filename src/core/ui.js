// Toasts, modal dialogs and small UI primitives.
import { esc } from './util.js';

export function toast(message, kind = 'info', ms = 3600) {
  const root = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = message;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, ms);
}

/**
 * Open a modal dialog.
 * @param {{title:string, body:string|Node, actions?:{label:string,value:any,kind?:string}[], dismissible?:boolean, wide?:boolean, onMount?:(panel:HTMLElement, close:(v:any)=>void)=>void}} opts
 * @returns {Promise<any>} resolves with the action value (or null when dismissed)
 */
export function modal({ title, body, actions = [{ label: 'Close', value: null }], dismissible = true, wide = false, onMount }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const prevFocus = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    const id = `m${Math.random().toString(36).slice(2, 7)}`;
    wrap.innerHTML = `
      <div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}">
        <div class="modal-head">
          <h2 id="${id}" class="headline-md">${esc(title)}</h2>
          ${dismissible ? '<button class="icon-btn" data-x aria-label="Close dialog">✕</button>' : ''}
        </div>
        <div class="modal-body"></div>
        <div class="modal-actions">
          ${actions
            .map((a, i) => `<button class="btn ${a.kind === 'primary' ? '' : a.kind === 'danger' ? 'btn-danger' : 'btn-outline'}" data-i="${i}">${esc(a.label)}</button>`)
            .join('')}
        </div>
      </div>`;
    const bodyEl = wrap.querySelector('.modal-body');
    if (typeof body === 'string') bodyEl.innerHTML = body;
    else if (body) bodyEl.appendChild(body);
    root.appendChild(wrap);
    document.body.classList.add('modal-open');

    const close = (v) => {
      document.removeEventListener('keydown', onKey);
      wrap.classList.remove('show');
      setTimeout(() => {
        wrap.remove();
        if (!root.children.length) document.body.classList.remove('modal-open');
      }, 200);
      prevFocus?.focus?.();
      resolve(v);
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) close(null);
      if (e.key === 'Tab') {
        const f = [...wrap.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap && dismissible) close(null);
      if (e.target.closest('[data-x]')) close(null);
      const b = e.target.closest('[data-i]');
      if (b) close(actions[+b.dataset.i].value);
    });
    requestAnimationFrame(() => {
      wrap.classList.add('show');
      const primary = wrap.querySelector('.modal-actions .btn:not(.btn-outline)') || wrap.querySelector('button');
      primary?.focus();
    });
    onMount?.(wrap.querySelector('.modal'), close);
  });
}

export const confirmDialog = (title, text, okLabel = 'Confirm', danger = false, cancelLabel = 'Cancel') =>
  modal({
    title,
    body: `<p class="body-sm">${esc(text)}</p>`,
    actions: [
      { label: cancelLabel, value: false },
      { label: okLabel, value: true, kind: danger ? 'danger' : 'primary' },
    ],
  }).then((v) => v === true);

export const spinner = (label = 'Loading') => `<div class="loading" role="status"><span class="spin" aria-hidden="true"></span><span class="label-caps">${esc(label)}…</span></div>`;

export const errorState = (msg, retryLabel = 'Retry') =>
  `<div class="state-box"><p class="body-lg">${esc(msg)}</p><button class="btn" data-retry>${esc(retryLabel)}</button></div>`;

export const arrow = '<span class="arrow" aria-hidden="true">→</span>';

/** Cursor-tracking floating preview (design system "Hover Preview"). */
export function bindHoverPreview(container, getHtml) {
  const fp = document.getElementById('float-preview');
  if (!fp || matchMedia('(hover: none)').matches) return;
  container.addEventListener('pointerover', (e) => {
    const row = e.target.closest('[data-preview]');
    if (!row || !container.contains(row)) return;
    fp.innerHTML = getHtml(row.dataset.preview);
    fp.classList.add('show');
  });
  container.addEventListener('pointermove', (e) => {
    fp.style.transform = `translate(${e.clientX + 24}px, ${e.clientY - 160}px)`;
  });
  container.addEventListener('pointerout', (e) => {
    const row = e.target.closest('[data-preview]');
    if (row && !row.contains(e.relatedTarget)) fp.classList.remove('show');
  });
}
export function hideHoverPreview() {
  document.getElementById('float-preview')?.classList.remove('show');
}
