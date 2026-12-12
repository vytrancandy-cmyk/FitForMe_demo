// SIMULATED THIRD-PARTY: Inventory System.
// Holds the official stock level of every garment size–colour combination (C-06).
// It keeps its own storage key, separate from FitForMe's data, to mimic an external system.
//
// Atomicity (C-09): JavaScript runs on a single thread, so reserve() checks every line and then
// decrements every line without yielding – no other customer's request can interleave, so two
// customers can never both buy the last unit.
import { load, save } from '../core/util.js';

const KEY = 'ffm.ext.inventory';
let state = load(KEY, null);
const listeners = new Set();

const persist = () => {
  save(KEY, state);
  listeners.forEach((fn) => fn());
};
const k = (garmentId, size, color) => `${garmentId}|${size}|${color}`;

export const Inventory = {
  name: 'Inventory System (simulated)',
  isSeeded: () => !!state,
  seed(stock) {
    state = { stock, log: [] };
    persist();
  },
  reset() {
    state = null;
    localStorage.removeItem(KEY);
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Full snapshot, used by FitForMe to refresh its synchronised copy. */
  snapshot: () => ({ ...(state?.stock || {}) }),
  get: (garmentId, size, color) => state?.stock[k(garmentId, size, color)] ?? 0,

  /** Admin catalogue changes push stock here (FR-63). */
  setMany(garmentId, entries, source) {
    for (const [key, qty] of Object.entries(entries)) {
      const [size, color] = key.split('|');
      state.stock[k(garmentId, size, color)] = Math.max(0, Math.floor(+qty || 0));
    }
    state.log.unshift({ at: Date.now(), op: 'set', garmentId, source });
    state.log = state.log.slice(0, 200);
    persist();
  },

  /** All-or-nothing reservation. @returns {{ok:true}|{ok:false, short:number[]}} */
  reserve(lines, ref) {
    const need = {};
    lines.forEach((l) => {
      const key = k(l.garmentId, l.size, l.color);
      need[key] = (need[key] || 0) + l.qty;
    });
    const short = lines.map((l, i) => ((state.stock[k(l.garmentId, l.size, l.color)] ?? 0) < need[k(l.garmentId, l.size, l.color)] ? i : -1)).filter((i) => i >= 0);
    if (short.length) return { ok: false, short };
    for (const [key, q] of Object.entries(need)) state.stock[key] -= q;
    state.log.unshift({ at: Date.now(), op: 'reserve', ref, lines: lines.length });
    persist();
    return { ok: true };
  },

  /** Return reserved stock (order cancelled by any route). */
  release(lines, ref) {
    lines.forEach((l) => {
      const key = k(l.garmentId, l.size, l.color);
      state.stock[key] = (state.stock[key] ?? 0) + l.qty;
    });
    state.log.unshift({ at: Date.now(), op: 'release', ref, lines: lines.length });
    persist();
  },
  log: () => state?.log || [],
};
