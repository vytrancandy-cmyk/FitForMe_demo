/**
 * Mock "backend" store. Everything the real system would keep on a server
 * (catalogue, inventory copy, accounts, carts, orders, sent e-mails) lives here
 * and is persisted to localStorage so the demo survives reloads.
 */
import { useSyncExternalStore } from 'react';
import type { CartItem, Garment, Order, Patch, User, VerificationEmail } from '../types';
import { buildSeedGarments } from '../data/garments';
import { buildSeedPatches } from '../data/patches';
import { buildSeedOrders, buildSeedUsers } from '../data/seedAccounts';

export interface DBState {
  version: number;
  garments: Garment[];
  patches: Patch[];
  users: User[];
  carts: Record<string, CartItem[]>;
  orders: Order[];
  emails: VerificationEmail[];
  /** Failed sign-in timestamps per e-mail (NFR-06). */
  loginFailures: Record<string, string[]>;
}

const KEY = 'ffm.db';
// v6: seed names are English keys, translated when shown (NFR-14)
const VERSION = 6;

function seed(): DBState {
  const garments = buildSeedGarments();
  const users = buildSeedUsers();
  return {
    version: VERSION,
    garments,
    patches: buildSeedPatches(),
    users,
    carts: {},
    orders: buildSeedOrders(garments),
    emails: [],
    loginFailures: {},
  };
}

function load(): DBState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DBState;
      if (parsed.version === VERSION) return parsed;
    }
  } catch {
    /* corrupted storage — fall back to seed */
  }
  return seed();
}

let state: DBState = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('[FitForMe demo] Could not persist demo data (storage full?)', e);
  }
}
persist();

export function getState(): DBState {
  return state;
}

export function setState(updater: (s: DBState) => DBState): void {
  state = updater(state);
  persist();
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Subscribe a component to a slice of the store. Selectors must return stable references. */
export function useDb<T>(selector: (s: DBState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export function resetDemoData() {
  state = seed();
  persist();
  sessionStorage.clear();
  localStorage.removeItem('ffm.session');
  listeners.forEach((l) => l());
}

// keep tabs in sync
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = load();
    listeners.forEach((l) => l());
  }
});
