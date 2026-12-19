/**
 * DATA ACCESS LAYER — demo database.
 *
 * Everything the real system would keep in a server database (catalogue, the synchronised
 * stock copy, accounts, carts, orders, the demo e-mail inbox) lives here and is persisted to
 * localStorage so the demo survives reloads. Only repositories and the simulated adapters in
 * the Integration layer read or write it; services and the browser never touch it directly.
 */
import type { CartItem, Garment, Order, Patch, User, VerificationEmail } from '../../shared/types';
import { buildSeedGarments } from './seed/garments';
import { buildSeedPatches } from '../../shared/reference/defaultPatches';
import { buildSeedOrders, buildSeedUsers } from './seed/seedAccounts';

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
/** Working copy of an open transaction; null when no transaction is running. */
let draft: DBState | null = null;
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('[FitForMe demo] Could not persist demo data (storage full?)', e);
  }
}
persist();

function commit(next: DBState) {
  state = next;
  persist();
  listeners.forEach((l) => l());
}

/** Current data, including uncommitted writes of the running transaction. */
export function read(): DBState {
  return draft ?? state;
}

/** Apply a change. Inside a transaction it is held until the transaction commits. */
export function write(updater: (s: DBState) => DBState): void {
  if (draft) draft = updater(draft);
  else commit(updater(state));
}

/**
 * Run several repository calls as one all-or-nothing unit (C-09, C-10, NFR-18).
 * Writes are committed together at the end; if the function throws, none of them is kept.
 * Nested calls join the outer transaction.
 */
export function transaction<T>(fn: () => T): T {
  if (draft) return fn();
  draft = state;
  try {
    const result = fn();
    const next = draft;
    draft = null;
    if (next !== state) commit(next);
    return result;
  } catch (e) {
    draft = null; // roll back
    throw e;
  }
}

/** Observer: called after every committed change (used by the browser's client Model). */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetDemoData() {
  commit(seed());
  sessionStorage.clear();
  localStorage.removeItem('ffm.session');
}

// keep tabs in sync
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = load();
    listeners.forEach((l) => l());
  }
});
