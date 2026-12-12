// Client-side state: signed-in user, the in-progress design (browser session only, UC-03
// postcondition) and a pending "Add to cart" kept across sign-in/registration (FR-09, FR-35, FR-46).
import { load, save } from './util.js';
import * as api from '../services/backend.js';

export const session = { user: null };
export function refreshUser() {
  session.user = api.currentUser();
  return session.user;
}

const DKEY = 'ffm.design';
export const Design = {
  get: () => load(DKEY, null, sessionStorage),
  set: (d) => save(DKEY, d, sessionStorage),
  clear: () => sessionStorage.removeItem(DKEY),
};

const PKEY = 'ffm.pendingAdd';
export const PendingAdd = {
  get: () => load(PKEY, null, sessionStorage),
  set: (p) => save(PKEY, p, sessionStorage),
  clear: () => sessionStorage.removeItem(PKEY),
};

/** Remember where a guest came from so Cancel on the auth page can return there. */
const RKEY = 'ffm.returnTo';
export const ReturnTo = {
  get: () => sessionStorage.getItem(RKEY),
  set: (h) => sessionStorage.setItem(RKEY, h),
  clear: () => sessionStorage.removeItem(RKEY),
};
