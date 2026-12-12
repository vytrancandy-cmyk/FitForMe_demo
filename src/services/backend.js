// FitForMe application logic ("server side", running in the browser for this frontend-only build).
// Data persists in localStorage under its own key. External systems are reached only through the
// simulated service modules (Inventory, Email, Payment Gateway), mirroring the SRS architecture.
import { load, save, uid, latency, isoDayVN } from '../core/util.js';
import { hashPassword, randomToken, hmac, safeEqual } from './crypto.js';
import { Inventory } from './inventory.js';
import { EmailService } from './emailService.js';
import { PaymentGateway, MERCHANT_SECRET } from './paymentGateway.js';
import { buildSeed, DEMO_ACCOUNTS } from './seed.js';
import { TYPES, TYPE_IDS, SIZES, COLOURS, designSurcharge, printAreas } from '../garments.js';

const KEY = 'ffm.server';
const TOKEN_KEY = 'ffm.token';
const VERSION = 3;
const PAGE_SIZE = 20;
const SESSION_IDLE_MS = 60 * 60 * 1000; // NFR-07
const LOCK_WINDOW_MS = 15 * 60 * 1000; // NFR-06
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // FR-07
const RESEND_GAP_MS = 60 * 1000; // FR-08
export const ORDER_FLOW = ['Confirmed', 'In production', 'Shipped', 'Delivered'];
export const ORDER_STATUSES = ['Pending payment', ...ORDER_FLOW, 'Cancelled'];

export class ApiError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

let db = null;
const persist = () => save(KEY, db);
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
const pub = (u) => u && { id: u.id, name: u.name, email: u.email, verified: u.verified, role: u.role };
const timeoutMs = () => (db.settings.paymentTimeoutMin || 30) * 60 * 1000;

// ---------------- init / seed ----------------
async function seedAll() {
  const { garments, stock, patches } = buildSeed();
  const users = [];
  for (const a of DEMO_ACCOUNTS) {
    const salt = randomToken(8);
    users.push({ id: uid('u'), name: a.name, email: a.email, role: a.role, verified: a.verified, salt, hash: await hashPassword(a.password, salt), createdAt: Date.now() - 864e5 * 40 });
  }
  db = {
    version: VERSION,
    garments: garments.map((g) => ({ ...g, useRender: true })),
    patches,
    users,
    sessions: {},
    carts: {},
    orders: [],
    verifyTokens: {},
    resetTokens: {},
    loginFailures: {},
    locks: {},
    accessLog: [],
    settings: { paymentTimeoutMin: 30 },
    stockCache: {},
  };
  Inventory.seed(stock);
  PaymentGateway.reset();
  seedOrders();
  syncStock();
  persist();
}

function seedOrders() {
  const an = db.users.find((u) => u.email === 'an@fitforme.vn');
  const pick = (gid, color, size, qty, text, col = '#ffffff') => {
    const g = db.garments.find((x) => x.id === gid);
    const area = printAreas(g)[0];
    const elements = text ? [{ id: uid('el'), type: 'text', view: area.view, areaId: area.id, x: area.x + area.w / 2, y: area.y + area.h / 3, rot: 0, text, font: 'Inter', color: col, size: 16 }] : [];
    const unitPrice = g.price + designSurcharge(elements);
    return { garmentId: g.id, name: g.name, type: g.type, garmentSnapshot: { type: g.type, printAreas: g.printAreas }, color, size, qty, unitPrice, lineTotal: unitPrice * qty, design: { elements } };
  };
  const day = 864e5;
  const now = Date.now();
  const mk = (n, ago, status, items, extra = {}) => {
    const created = now - ago;
    const total = items.reduce((s, i) => s + i.lineTotal, 0);
    const timeline = [{ status: 'Pending payment', at: created, source: 'Customer (order placed)' }];
    const steps = status === 'Cancelled' ? ['Confirmed', 'Cancelled'] : status === 'Pending payment' ? [] : ORDER_FLOW.slice(0, ORDER_FLOW.indexOf(status) + 1);
    steps.forEach((s, i) => timeline.push({ status: s, at: created + (i + 1) * 3 * 3600e3 * (i ? 6 : 0.01), source: s === 'Confirmed' ? 'Payment Gateway' : 'Admin: admin@fitforme.vn' }));
    const paid = status !== 'Pending payment';
    db.orders.push({
      id: `FFM-${isoDayVN(created).replaceAll('-', '').slice(2)}-${n}`,
      userId: an.id,
      customerName: an.name,
      email: an.email,
      items,
      total,
      status,
      createdAt: created,
      expiresAt: status === 'Pending payment' ? now + timeoutMs() : null,
      timeline,
      payment: { status: status === 'Cancelled' ? 'Refunded' : paid ? 'Paid' : 'Awaiting payment', transactionId: paid ? `txn_seed${n}` : null, method: paid ? 'Card (sandbox)' : null },
      shipping: paid ? { name: an.name, phone: '0901 234 567', address: '12 Nguyen Hue, Ben Nghe Ward', city: 'Ho Chi Minh City' } : null,
      refunds: status === 'Cancelled' ? [{ id: 'rf_seed', amount: total, status: 'Processed', at: created + day }] : [],
      paymentLog: [],
      ...extra,
    });
  };
  mk('4821', day * 12, 'Delivered', [pick('g001', 'black', 'M', 2, 'SAIGON'), pick('g013', 'beige', 'L', 1, 'FFM', '#161616')]);
  mk('5307', day * 6, 'Shipped', [pick('g008', 'grey', 'L', 1, 'HELLO', '#161616')]);
  mk('5590', day * 3, 'In production', [pick('g002', 'white', 'S', 1, 'STUDIO', '#161616')]);
  mk('6012', day * 1, 'Confirmed', [pick('g009', 'olive', 'XL', 1, 'MIDNIGHT'), pick('g001', 'white', 'M', 1, null)]);
  mk('6110', day * 2, 'Cancelled', [pick('g018', 'olive', 'M', 1, 'UTILITY')]);
  db.orders.sort((a, b) => b.createdAt - a.createdAt);
}

export async function init() {
  db = load(KEY, null);
  if (!db || db.version !== VERSION || !Inventory.isSeeded()) await seedAll();
  PaymentGateway.registerWebhook(handlePaymentCallback);
  Inventory.onChange(syncStock);
  syncStock();
  sweepExpired();
  setInterval(sweepExpired, 10000);
  // Keep tabs (e.g. the mock mailbox) in sync.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      db = load(KEY, db);
      emit('ffm:data');
    }
  });
}

export async function resetDemo() {
  [KEY, TOKEN_KEY].forEach((k) => localStorage.removeItem(k));
  Inventory.reset();
  EmailService.clear();
  sessionStorage.clear();
  await seedAll();
}

/** FitForMe's synchronised copy of Inventory System stock, for catalogue display (C-06). */
function syncStock() {
  if (!db) return;
  db.stockCache = Inventory.snapshot();
}
const stockOf = (gid, size, color) => db.stockCache[`${gid}|${size}|${color}`] ?? 0;
const garmentInStock = (g) => g.sizes.some((s) => g.colors.some((c) => stockOf(g.id, s, c) > 0));
const totalStock = (g) => g.sizes.reduce((t, s) => t + g.colors.reduce((u, c) => u + stockOf(g.id, s, c), 0), 0);

// ---------------- sessions & auth ----------------
function session() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  const s = db.sessions[token];
  if (!s) return null;
  if (Date.now() - s.lastActive > SESSION_IDLE_MS) {
    delete db.sessions[token];
    persist();
    localStorage.removeItem(TOKEN_KEY);
    emit('ffm:auth', { expired: true });
    return null;
  }
  if (Date.now() - s.lastActive > 30000) {
    s.lastActive = Date.now();
    persist();
  }
  return { token, user: db.users.find((u) => u.id === s.userId) };
}
function startSession(user) {
  const token = randomToken();
  db.sessions[token] = { userId: user.id, lastActive: Date.now() };
  localStorage.setItem(TOKEN_KEY, token);
  persist();
  emit('ffm:auth');
}
function requireUser() {
  const s = session();
  if (!s?.user) throw new ApiError('UNAUTHENTICATED', 'Please sign in to continue.');
  return s.user;
}
function requireAdmin(page) {
  const s = session();
  if (s?.user?.role !== 'admin') {
    db.accessLog.unshift({ at: Date.now(), account: s?.user?.email || 'guest', page }); // NFR-08
    db.accessLog = db.accessLog.slice(0, 200);
    persist();
    throw new ApiError('FORBIDDEN', 'Access denied');
  }
  return s.user;
}

export function currentUser() {
  return pub(session()?.user);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const passwordIssues = (pw) => {
  const issues = [];
  if ((pw || '').length < 8) issues.push('length');
  if (!/[A-Za-z]/.test(pw || '')) issues.push('letter');
  if (!/\d/.test(pw || '')) issues.push('digit');
  return issues;
};

async function sendVerification(user) {
  const token = randomToken(16);
  db.verifyTokens[token] = { userId: user.id, expiresAt: Date.now() + VERIFY_TTL_MS, usedAt: null };
  user.lastVerifySent = Date.now();
  persist();
  await EmailService.send({
    to: user.email,
    subject: 'Verify your FitForMe email address',
    text: `Hi ${user.name},\n\nThanks for joining FitForMe. Please confirm your email address so you can place orders. This link works once and expires in 24 hours.`,
    link: `#/verify?token=${token}`,
    linkLabel: 'Verify my email',
  });
}

export async function register({ name, email, password, confirm, consent }) {
  await latency(300, 700);
  const fields = {};
  email = String(email || '').trim().toLowerCase();
  if (!String(name || '').trim()) fields.name = 'Enter your full name.';
  if (!EMAIL_RE.test(email)) fields.email = 'Enter a valid email address.';
  else if (db.users.some((u) => u.email === email)) fields.email = 'This email is already registered.';
  if (passwordIssues(password).length) fields.password = 'Password must have at least 8 characters, including a letter and a digit.';
  if (password !== confirm) fields.confirm = 'Passwords do not match.';
  if (!consent) fields.consent = 'You must accept the Terms and Privacy Policy.';
  if (Object.keys(fields).length) throw new ApiError(fields.email === 'This email is already registered.' && Object.keys(fields).length === 1 ? 'EMAIL_EXISTS' : 'VALIDATION', 'Please fix the highlighted fields.', { fields });
  // Demo hook for AF3: any address containing "+fail" simulates a server-side creation failure.
  if (email.includes('+fail')) throw new ApiError('CREATE_FAILED', 'We could not create your account. Please try again.');
  const salt = randomToken(8);
  const user = { id: uid('u'), name: name.trim(), email, role: 'customer', verified: false, salt, hash: await hashPassword(password, salt), createdAt: Date.now(), consentAt: Date.now() };
  db.users.push(user);
  startSession(user);
  sendVerification(user); // asynchronous hand-off to the Email Service (FR-06)
  return pub(user);
}

export async function login({ email, password }) {
  await latency(250, 600);
  email = String(email || '').trim().toLowerCase();
  const now = Date.now();
  if (db.locks[email] > now) {
    const mins = Math.ceil((db.locks[email] - now) / 60000);
    throw new ApiError('LOCKED', `Too many failed attempts. This account is locked for ${mins} more minute${mins === 1 ? '' : 's'}.`);
  }
  const user = db.users.find((u) => u.email === email);
  const ok = user && (await hashPassword(password || '', user.salt)) === user.hash;
  if (!ok) {
    const recent = (db.loginFailures[email] || []).filter((t) => now - t < LOCK_WINDOW_MS);
    recent.push(now);
    db.loginFailures[email] = recent;
    if (recent.length >= 5) {
      db.locks[email] = now + LOCK_WINDOW_MS;
      db.loginFailures[email] = [];
      persist();
      throw new ApiError('LOCKED', 'Too many failed attempts. This account is locked for 15 minutes.');
    }
    persist();
    throw new ApiError('BAD_CREDENTIALS', `Incorrect email or password. ${5 - recent.length} attempt${5 - recent.length === 1 ? '' : 's'} left before a 15-minute lock.`);
  }
  db.loginFailures[email] = [];
  startSession(user);
  return pub(user);
}

export async function logout() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) delete db.sessions[token];
  localStorage.removeItem(TOKEN_KEY);
  persist();
  emit('ffm:auth');
  emit('ffm:cart');
}

export async function resendVerification() {
  await latency();
  const user = requireUser();
  if (user.verified) return { already: true };
  const wait = RESEND_GAP_MS - (Date.now() - (user.lastVerifySent || 0));
  if (wait > 0) throw new ApiError('TOO_SOON', `Please wait ${Math.ceil(wait / 1000)} seconds before requesting another email.`, { wait });
  await sendVerification(user);
  return { sent: true };
}

export async function verifyEmail(token) {
  await latency();
  const rec = db.verifyTokens[token];
  if (!rec) throw new ApiError('INVALID', 'This verification link is not valid.');
  if (rec.usedAt) throw new ApiError('USED', 'This verification link has already been used.');
  if (Date.now() > rec.expiresAt) throw new ApiError('EXPIRED', 'This verification link has expired.');
  const user = db.users.find((u) => u.id === rec.userId);
  rec.usedAt = Date.now();
  user.verified = true;
  persist();
  emit('ffm:auth');
  return pub(user);
}

/** Demo helper: make a verification link look 25 hours old. */
export function expireVerificationLink(token) {
  if (db.verifyTokens[token]) {
    db.verifyTokens[token].expiresAt = Date.now() - 3600e3;
    persist();
  }
}

export async function forgotPassword(email) {
  await latency();
  email = String(email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email === email);
  if (user) {
    const token = randomToken(16);
    db.resetTokens[token] = { userId: user.id, expiresAt: Date.now() + 3600e3, usedAt: null };
    persist();
    await EmailService.send({ to: email, subject: 'Reset your FitForMe password', text: `Hi ${user.name},\n\nUse the link below to choose a new password. It expires in 1 hour.`, link: `#/reset?token=${token}`, linkLabel: 'Reset password' });
  }
  return { ok: true };
}

export async function resetPassword(token, password, confirm) {
  await latency();
  const rec = db.resetTokens[token];
  if (!rec || rec.usedAt || Date.now() > rec.expiresAt) throw new ApiError('INVALID', 'This reset link is invalid or has expired.');
  if (passwordIssues(password).length) throw new ApiError('VALIDATION', 'Password must have at least 8 characters, including a letter and a digit.');
  if (password !== confirm) throw new ApiError('VALIDATION', 'Passwords do not match.');
  const user = db.users.find((u) => u.id === rec.userId);
  user.salt = randomToken(8);
  user.hash = await hashPassword(password, user.salt);
  rec.usedAt = Date.now();
  persist();
  return { ok: true };
}

// ---------------- catalogue ----------------
export const meta = () => ({ types: TYPE_IDS.map((id) => ({ id, label: TYPES[id].label })), sizes: SIZES, colours: COLOURS, pageSize: PAGE_SIZE });

export async function listGarments({ q = '', type = '', size = '', color = '', min = '', max = '', sort = 'featured', page = 1 } = {}) {
  await latency(150, 450);
  if (localStorage.getItem('ffm.demo.failCatalogue') === '1') {
    localStorage.removeItem('ffm.demo.failCatalogue');
    throw new ApiError('NETWORK', 'The catalogue could not be loaded.');
  }
  const kw = q.trim().toLowerCase();
  let items = db.garments.filter((g) => g.active);
  if (kw) items = items.filter((g) => `${g.name} ${g.description}`.toLowerCase().includes(kw));
  if (type) items = items.filter((g) => g.type === type);
  if (size) items = items.filter((g) => g.sizes.includes(size));
  if (color) items = items.filter((g) => g.colors.includes(color));
  if (min !== '' && !isNaN(+min)) items = items.filter((g) => g.price >= +min);
  if (max !== '' && !isNaN(+max)) items = items.filter((g) => g.price <= +max);
  const cmp = {
    featured: (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.createdAt - a.createdAt,
    newest: (a, b) => b.createdAt - a.createdAt,
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
  }[sort] || (() => 0);
  items = items.map((g) => ({ ...g, inStock: garmentInStock(g) })).sort((a, b) => (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0) || cmp(a, b)); // FR-12
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const p = Math.min(Math.max(1, +page || 1), pages);
  return { items: items.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE), total, page: p, pages };
}

export async function featured() {
  await latency(80, 200);
  return db.garments.filter((g) => g.active && g.featured).map((g) => ({ ...g, inStock: garmentInStock(g) }));
}

export async function getGarment(id, { allowInactive = false } = {}) {
  await latency(100, 300);
  const g = db.garments.find((x) => x.id === id);
  if (!g || (!g.active && !allowInactive)) throw new ApiError('NOT_FOUND', 'This garment is no longer available.');
  const stock = {};
  g.sizes.forEach((s) => g.colors.forEach((c) => (stock[`${s}|${c}`] = stockOf(g.id, s, c))));
  return { ...g, stock, inStock: garmentInStock(g) };
}

export async function listPatches() {
  await latency(60, 160);
  return db.patches;
}

// ---------------- cart ----------------
function cartOf(userId) {
  return (db.carts[userId] ||= []);
}
function decorate(item) {
  const g = db.garments.find((x) => x.id === item.garmentId);
  const available = g ? stockOf(g.id, item.size, item.color) : 0;
  const unitPrice = (g?.price ?? item.basePrice) + designSurcharge(item.design?.elements);
  const outOfStock = !g || !g.active || available < item.qty; // FR-53
  return { ...item, unitPrice, lineTotal: unitPrice * item.qty, available, outOfStock, inactive: !g?.active };
}

export async function getCart() {
  await latency(100, 250);
  const user = requireUser();
  const items = cartOf(user.id).map(decorate);
  return { items, total: items.reduce((s, i) => s + i.lineTotal, 0), count: items.reduce((s, i) => s + i.qty, 0) };
}

export function cartCount() {
  const s = session();
  if (!s?.user) return 0;
  return cartOf(s.user.id).reduce((n, i) => n + i.qty, 0);
}

export async function addToCart({ garmentId, size, color, design }) {
  await latency(200, 450);
  const user = requireUser();
  const g = db.garments.find((x) => x.id === garmentId && x.active);
  if (!g) throw new ApiError('NOT_FOUND', 'This garment is no longer available.');
  if (stockOf(g.id, size, color) < 1) throw new ApiError('OUT_OF_STOCK', `${g.name} in ${size} is out of stock.`);
  const item = { id: uid('ci'), garmentId, name: g.name, type: g.type, garmentSnapshot: { type: g.type, printAreas: g.printAreas }, size, color, qty: 1, basePrice: g.price, design: { elements: design?.elements || [] }, addedAt: Date.now() };
  cartOf(user.id).push(item);
  if (!persist()) {
    cartOf(user.id).pop();
    throw new ApiError('STORAGE', 'Your browser storage is full. Remove some cart items or use smaller images.');
  }
  emit('ffm:cart');
  return decorate(item);
}

export async function updateCartQty(itemId, qty) {
  await latency(150, 400);
  const user = requireUser();
  const item = cartOf(user.id).find((i) => i.id === itemId);
  if (!item) throw new ApiError('NOT_FOUND', 'Item not found.');
  const available = stockOf(item.garmentId, item.size, item.color);
  const n = Number(qty);
  if (Number.isInteger(n) && n >= 1 && n > available && available < 10) throw new ApiError('LIMIT', `Only ${available} available`);
  if (!Number.isInteger(n) || n < 1 || n > 10) throw new ApiError('LIMIT', 'Enter a quantity between 1 and 10');
  item.qty = n;
  persist();
  emit('ffm:cart');
  return decorate(item);
}

export async function removeCartItem(itemId) {
  await latency(150, 350);
  const user = requireUser();
  db.carts[user.id] = cartOf(user.id).filter((i) => i.id !== itemId);
  persist();
  emit('ffm:cart');
}

// ---------------- orders & payment ----------------
function newOrderId() {
  let id;
  do id = `FFM-${isoDayVN(Date.now()).replaceAll('-', '').slice(2)}-${Math.floor(1000 + Math.random() * 9000)}`;
  while (db.orders.some((o) => o.id === id));
  return id;
}

export async function placeOrder() {
  await latency(250, 500);
  const user = requireUser();
  if (!user.verified) throw new ApiError('UNVERIFIED', 'Please verify your email before placing an order.');
  const cart = cartOf(user.id).map(decorate);
  if (!cart.length) throw new ApiError('EMPTY', 'Your cart is empty');
  const inactive = cart.filter((i) => i.inactive).map((i) => i.id);
  if (inactive.length) throw new ApiError('OUT_OF_STOCK', 'Some items are out of stock.', { itemIds: inactive });
  // FR-54 / C-09: check-and-reserve as one atomic step at the Inventory System.
  const lines = cart.map((i) => ({ garmentId: i.garmentId, size: i.size, color: i.color, qty: i.qty }));
  const orderId = newOrderId();
  const res = Inventory.reserve(lines, orderId);
  if (!res.ok) throw new ApiError('OUT_OF_STOCK', 'Some items are out of stock.', { itemIds: res.short.map((ix) => cart[ix].id) });
  const now = Date.now();
  const order = {
    id: orderId,
    userId: user.id,
    customerName: user.name,
    email: user.email,
    items: cart.map(({ id, garmentId, name, type, garmentSnapshot, size, color, qty, unitPrice, lineTotal, design }) => ({ cartItemId: id, garmentId, name, type, garmentSnapshot, size, color, qty, unitPrice, lineTotal, design })),
    total: cart.reduce((s, i) => s + i.lineTotal, 0),
    status: 'Pending payment',
    createdAt: now,
    expiresAt: now + timeoutMs(),
    timeline: [{ status: 'Pending payment', at: now, source: 'Customer (order placed)' }],
    payment: { status: 'Awaiting payment', transactionId: null },
    shipping: null,
    refunds: [],
    paymentLog: [],
  };
  db.orders.unshift(order);
  persist();
  const { redirectUrl, sessionId } = await PaymentGateway.createSession({ orderId, amount: order.total, returnUrl: `#/checkout/result?order=${orderId}`, description: `FitForMe order ${orderId}` });
  order.gatewaySession = sessionId;
  persist();
  return { orderId, redirectUrl };
}

/** Merchant callback endpoint for the Payment Gateway. */
async function handlePaymentCallback(payload, signature) {
  db = load(KEY, db);
  const expected = await hmac(MERCHANT_SECRET, payload);
  let result = null;
  try {
    result = JSON.parse(payload);
  } catch {
    /* ignore */
  }
  const order = result && db.orders.find((o) => o.id === result.orderId);
  if (!safeEqual(expected, signature)) {
    // NFR-17 / AF5: reject unverified results; order status unchanged.
    order?.paymentLog.push({ at: Date.now(), event: 'Rejected payment result: signature verification failed' });
    persist();
    emit('ffm:data');
    return { accepted: false };
  }
  if (!order) return { accepted: false };
  const now = Date.now();
  order.paymentLog.push({ at: now, event: `Verified result from gateway: ${result.outcome}` });
  if (order.status === 'Pending payment') {
    if (result.outcome === 'success') {
      // FR-57: confirm and empty the cart only while pending.
      order.status = 'Confirmed';
      order.payment = { status: 'Paid', transactionId: result.transactionId, method: result.method, paidAt: result.completedAt };
      order.shipping = result.delivery;
      order.timeline.push({ status: 'Confirmed', at: now, source: 'Payment Gateway' });
      const ids = new Set(order.items.map((i) => i.cartItemId));
      db.carts[order.userId] = (db.carts[order.userId] || []).filter((i) => !ids.has(i.id));
    } else {
      // FR-59: failed or cancelled payment.
      order.status = 'Cancelled';
      order.payment = { status: result.outcome === 'failed' ? 'Payment failed' : 'Payment cancelled', transactionId: null };
      order.timeline.push({ status: 'Cancelled', at: now, source: 'Payment Gateway' });
      Inventory.release(order.items, order.id);
    }
  } else if (order.status === 'Cancelled' && result.outcome === 'success') {
    // FR-60: late payment after expiry – keep cancelled, request exactly one refund per payment.
    if (!order.refunds.some((r) => r.transactionId === result.transactionId)) {
      const refund = await PaymentGateway.requestRefund({ orderId: order.id, transactionId: result.transactionId, amount: result.amount, reason: 'Payment received after order expired' });
      order.refunds.push(refund);
      order.payment = { status: 'Refunded (late payment)', transactionId: result.transactionId };
      order.paymentLog.push({ at: Date.now(), event: `Late payment refunded (${refund.id})` });
    }
  }
  persist();
  emit('ffm:cart');
  emit('ffm:data');
  return { accepted: true };
}

/** FR-60: cancel pending orders with no verified result after the timeout. */
export function sweepExpired() {
  if (!db) return;
  db = load(KEY, db);
  let changed = false;
  const now = Date.now();
  db.orders.forEach((o) => {
    if (o.status === 'Pending payment' && o.expiresAt && now > o.expiresAt) {
      o.status = 'Cancelled';
      o.payment = { status: 'Expired – no payment received', transactionId: null };
      o.timeline.push({ status: 'Cancelled', at: now, source: 'Automatic expiry' });
      Inventory.release(o.items, o.id);
      changed = true;
    }
  });
  if (changed) {
    persist();
    emit('ffm:data');
  }
}

export async function getMyOrder(id) {
  await latency(100, 250);
  const user = requireUser();
  db = load(KEY, db);
  const o = db.orders.find((x) => x.id === id && x.userId === user.id);
  if (!o) throw new ApiError('NOT_FOUND', 'Order not found.');
  return structuredClone(o);
}

export const settings = () => ({ ...db.settings });
export function setPaymentTimeout(min) {
  db.settings.paymentTimeoutMin = Math.max(1, Math.min(30, +min || 30));
  persist();
}

// ---------------- admin: catalogue ----------------
export async function adminCheck(page) {
  await latency(60, 150);
  return pub(requireAdmin(page));
}

export async function adminListGarments({ q = '', status = '' } = {}) {
  await latency(120, 300);
  requireAdmin('Catalogue Management');
  const kw = q.trim().toLowerCase();
  return db.garments
    .filter((g) => (!kw || `${g.name} ${g.category}`.toLowerCase().includes(kw)) && (!status || (status === 'active') === g.active))
    .map((g) => ({ ...g, totalStock: totalStock(g), inStock: garmentInStock(g) }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function adminGetGarment(id) {
  requireAdmin('Catalogue Management');
  return getGarment(id, { allowInactive: true });
}

/** FR-63/64/65: validate and save; push stock to the Inventory System; publish. */
export async function adminSaveGarment(data) {
  await latency(300, 700);
  const admin = requireAdmin('Catalogue Management');
  const f = {};
  const name = String(data.name || '').trim();
  if (!name) f.name = 'Name is required.';
  if (!TYPE_IDS.includes(data.type)) f.type = 'Choose a category.';
  if (data.price === '' || data.price == null || isNaN(+data.price)) f.price = 'Price is required.';
  else if (+data.price < 0) f.price = 'Price cannot be negative.';
  if (!String(data.description || '').trim()) f.description = 'Description is required.';
  const imgs = data.images || [];
  if (imgs.some((s) => !/^data:image\/(png|jpeg|webp)/.test(s))) f.images = 'Images must be JPG, PNG or WEBP.';
  else if (!imgs.length && !data.useRender) f.images = 'Add at least one image.';
  if (!data.sizes?.length) f.sizes = 'Select at least one size.';
  if (!data.colors?.length) f.colors = 'Select at least one colour.';
  const pa = data.printAreas || {};
  const enabled = Object.values(pa).filter((a) => a.enabled);
  if (!enabled.length) f.printAreas = 'Enable at least one printable area.';
  else if (enabled.some((a) => !(+a.wcm > 0) || !(+a.hcm > 0))) f.printAreas = 'Maximum print size must be greater than 0 cm.';
  if (!data.model) f.model = 'Upload the 3D model file.';
  else if (!/\.(glb|gltf|obj)$/i.test(data.model)) f.model = '3D model must be a .glb, .gltf or .obj file.';
  const stock = data.stock || {};
  if (Object.values(stock).some((v) => v === '' || isNaN(+v))) f.stock = 'Enter a stock quantity for every size–colour.';
  else if (Object.values(stock).some((v) => +v < 0)) f.stock = 'Stock cannot be negative.';
  else if (Object.values(stock).some((v) => !Number.isInteger(+v))) f.stock = 'Stock must be a whole number.';
  if (Object.keys(f).length) throw new ApiError('VALIDATION', 'Please fix the highlighted fields.', { fields: f });

  let g = data.id ? db.garments.find((x) => x.id === data.id) : null;
  const record = {
    name,
    type: data.type,
    category: TYPES[data.type].label,
    description: String(data.description).trim(),
    price: Math.round(+data.price),
    sizes: SIZES.filter((s) => data.sizes.includes(s)),
    colors: data.colors,
    images: imgs,
    useRender: !!data.useRender,
    model: data.model,
    printAreas: Object.fromEntries(Object.entries(pa).map(([k, v]) => [k, { enabled: !!v.enabled, wcm: +v.wcm, hcm: +v.hcm }])),
    featured: !!data.featured,
  };
  if (g) Object.assign(g, record, { updatedAt: Date.now(), updatedBy: admin.email });
  else {
    g = { id: uid('g'), ...record, active: true, createdAt: Date.now() };
    db.garments.push(g);
  }
  const entries = {};
  g.sizes.forEach((s) => g.colors.forEach((c) => (entries[`${s}|${c}`] = +(stock[`${s}|${c}`] ?? 0))));
  Inventory.setMany(g.id, entries, `Admin: ${admin.email}`);
  syncStock();
  persist();
  emit('ffm:data');
  return g;
}

export async function adminSetActive(id, active) {
  await latency();
  requireAdmin('Catalogue Management');
  const g = db.garments.find((x) => x.id === id);
  g.active = active;
  persist();
  emit('ffm:data');
}

export async function adminSavePatch({ id, name, src }) {
  await latency();
  requireAdmin('Patch Library');
  const f = {};
  if (!String(name || '').trim()) f.name = 'Name is required.';
  if (!id && !src) f.src = 'Upload a PNG image.';
  if (src && !/^data:image\/(png|svg\+xml)/.test(src)) f.src = 'Patch image must be a PNG.';
  if (Object.keys(f).length) throw new ApiError('VALIDATION', 'Please fix the highlighted fields.', { fields: f });
  if (id) {
    const p = db.patches.find((x) => x.id === id);
    p.name = name.trim();
    if (src) p.src = src;
  } else db.patches.push({ id: uid('p'), name: name.trim(), src });
  persist();
}

export async function adminRemovePatch(id) {
  await latency();
  requireAdmin('Patch Library');
  db.patches = db.patches.filter((p) => p.id !== id);
  persist();
}

// ---------------- admin: orders ----------------
export async function adminListOrders({ q = '', status = '', from = '', to = '' } = {}) {
  await latency(120, 300);
  requireAdmin('Order Management');
  db = load(KEY, db);
  const kw = q.trim().toLowerCase();
  return db.orders
    .filter((o) => !kw || o.id.toLowerCase().includes(kw) || o.customerName.toLowerCase().includes(kw))
    .filter((o) => !status || o.status === status)
    .filter((o) => (!from || isoDayVN(o.createdAt) >= from) && (!to || isoDayVN(o.createdAt) <= to))
    .sort((a, b) => b.createdAt - a.createdAt); // FR-68
}

export async function adminGetOrder(id) {
  await latency(100, 250);
  requireAdmin('Order Management');
  db = load(KEY, db);
  const o = db.orders.find((x) => x.id === id);
  if (!o) throw new ApiError('NOT_FOUND', 'No orders found');
  return structuredClone(o);
}

export const nextStatus = (s) => (ORDER_FLOW.includes(s) && s !== 'Delivered' ? ORDER_FLOW[ORDER_FLOW.indexOf(s) + 1] : null);

/** FR-71 / C-10: compare-and-set so an order can never move twice or reach two final statuses. */
export async function adminAdvanceOrder(id, fromStatus) {
  await latency(200, 450);
  const admin = requireAdmin('Order Management');
  db = load(KEY, db);
  const o = db.orders.find((x) => x.id === id);
  if (o.status !== fromStatus) throw new ApiError('CONFLICT', `This order is now "${o.status}". Refresh and try again.`);
  const next = nextStatus(o.status);
  if (!next) throw new ApiError('NOT_ALLOWED', `Orders in "${o.status}" cannot be updated.`);
  o.status = next;
  o.timeline.push({ status: next, at: Date.now(), source: `Admin: ${admin.email}` });
  persist();
  return structuredClone(o);
}

/** FR-72: cancel a Confirmed order – return stock and request a refund. */
export async function adminCancelOrder(id, fromStatus) {
  await latency(250, 500);
  const admin = requireAdmin('Order Management');
  db = load(KEY, db);
  const o = db.orders.find((x) => x.id === id);
  if (o.status !== fromStatus) throw new ApiError('CONFLICT', `This order is now "${o.status}". Refresh and try again.`);
  if (o.status !== 'Confirmed') throw new ApiError('NOT_ALLOWED', 'Only Confirmed orders can be cancelled.');
  o.status = 'Cancelled';
  o.timeline.push({ status: 'Cancelled', at: Date.now(), source: `Admin: ${admin.email}` });
  Inventory.release(o.items, o.id);
  const refund = await PaymentGateway.requestRefund({ orderId: o.id, transactionId: o.payment.transactionId, amount: o.total, reason: 'Cancelled by store before production' });
  o.refunds.push(refund);
  o.payment = { ...o.payment, status: 'Refunded' };
  persist();
  return structuredClone(o);
}

export const accessLog = () => db.accessLog;
