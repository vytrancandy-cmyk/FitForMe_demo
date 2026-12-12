// Crypto helpers built on Web Crypto (available on localhost / HTTPS).
// A small non-cryptographic fallback keeps the demo usable on plain-HTTP LAN addresses.

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const hasSubtle = () => !!globalThis.crypto?.subtle;

function fallbackHash(str) {
  // FNV-1a over 4 lanes → 128-bit hex. NOT secure; only used when Web Crypto is unavailable.
  let out = '';
  for (let lane = 0; lane < 4; lane++) {
    let h = 0x811c9dc5 ^ (lane * 0x9e3779b1);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    out += h.toString(16).padStart(8, '0');
  }
  return out;
}

export function randomToken(bytes = 24) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** HMAC-SHA256 – used by the Payment Gateway to sign results (NFR-17). */
export async function hmac(secret, message) {
  if (!hasSubtle()) return fallbackHash(`${secret}|${message}`);
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/** Constant-time string comparison. */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Salted password hash (PBKDF2-SHA256) – passwords are never stored in plain text (NFR-15). */
export async function hashPassword(password, salt) {
  if (!hasSubtle()) return fallbackHash(`${salt}:${password}`);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 60000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}
