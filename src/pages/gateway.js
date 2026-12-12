// Hosted payment page of the SIMULATED Payment Gateway. Deliberately styled as a separate
// third-party site: FitForMe never renders card or delivery forms itself (C-03, C-05).
import { esc, qs } from '../core/util.js';
import { navigate } from '../core/router.js';
import { PaymentGateway } from '../services/paymentGateway.js';

const fmt = (n) => `${new Intl.NumberFormat('vi-VN').format(n)} VND`;

export function gatewayPage({ root, query }) {
  document.title = 'Secure payment – PayGate Sandbox';
  const s = PaymentGateway.getSession(query.get('session'));
  const shellHtml = (inner) => `<div class="gw"><div class="gw-bar"><b>PayGate</b><span>🔒 Secure hosted checkout</span></div>
    <div class="gw-sandbox">SANDBOX — simulated payment provider for the FitForMe prototype. No real money moves and no card data is collected.</div>${inner}</div>`;
  if (!s) {
    root.innerHTML = shellHtml(`<div class="gw-wrap" style="grid-template-columns:1fr"><div class="gw-card"><h2>Payment session not found</h2><p>This link is invalid or has expired.</p><button class="gw-btn" data-home>Return to merchant</button></div></div>`);
    qs('[data-home]', root).onclick = () => navigate('#/cart');
    return;
  }
  if (s.status !== 'open') {
    root.innerHTML = shellHtml(`<div class="gw-wrap" style="grid-template-columns:1fr"><div class="gw-card"><h2>This payment has already been completed (${esc(s.status)}).</h2><button class="gw-btn" data-ret>Return to FitForMe</button></div></div>`);
    qs('[data-ret]', root).onclick = () => navigate(s.returnUrl, { force: true });
    return;
  }
  root.innerHTML = shellHtml(`<div class="gw-wrap">
    <form class="gw-card" novalidate data-form>
      <h2>1. Delivery details</h2>
      <label for="gw-name">Full name</label><input id="gw-name" name="name" autocomplete="name" required/>
      <div class="gw-err" data-e="name"></div>
      <div class="gw-row"><div><label for="gw-phone">Phone</label><input id="gw-phone" name="phone" autocomplete="tel" inputmode="tel" required/><div class="gw-err" data-e="phone"></div></div>
        <div><label for="gw-city">City / Province</label><select id="gw-city" name="city"><option>Ho Chi Minh City</option><option>Ha Noi</option><option>Da Nang</option><option>Can Tho</option><option>Hai Phong</option><option>Other</option></select></div></div>
      <label for="gw-addr">Street address</label><input id="gw-addr" name="address" autocomplete="street-address" required/>
      <div class="gw-err" data-e="address"></div>
      <h2 style="margin-top:28px">2. Payment method</h2>
      <div class="gw-methods">
        <label><input type="radio" name="method" value="Card (sandbox)" checked/> 💳 Card — sandbox test card, auto-filled</label>
        <label><input type="radio" name="method" value="E-wallet (sandbox)"/> 📱 E-wallet — sandbox</label>
        <label><input type="radio" name="method" value="Bank transfer (sandbox)"/> 🏦 Domestic bank (ATM) — sandbox</label>
      </div>
      <button class="gw-btn" type="submit" data-pay>Pay ${fmt(s.amount)}</button>
      <button class="gw-btn warn" type="button" data-decline>Simulate declined payment</button>
      <button class="gw-btn alt" type="button" data-cancel>Cancel and return to FitForMe</button>
      <div class="gw-dev"><div style="font-size:12px;color:#4a5872">Developer testing</div>
        <button class="gw-btn warn" type="button" data-tamper>Send success result with an invalid signature</button></div>
    </form>
    <aside class="gw-card"><div style="font-size:13px;color:#4a5872">Merchant</div><div style="font-weight:600;margin-bottom:16px">FitForMe</div>
      <div style="font-size:13px;color:#4a5872">Order reference</div><div style="margin-bottom:16px">${esc(s.orderId)}</div>
      <div style="font-size:13px;color:#4a5872">Amount</div><div class="gw-amount">${fmt(s.amount)}</div>
      <p style="font-size:12px;color:#4a5872;margin-top:16px">Results are sent to the merchant as a signed (HMAC-SHA256) server-to-server callback.</p></aside>
  </div>`);
  const form = qs('[data-form]', root);
  const busy = (label) => {
    form.querySelectorAll('button').forEach((b) => (b.disabled = true));
    qs('[data-pay]', form).textContent = label;
  };
  const finish = async (outcome, opts = {}) => {
    busy(outcome === 'success' ? 'Processing payment…' : 'Returning to merchant…');
    const { returnUrl } = await PaymentGateway.complete(s.id, outcome, opts);
    navigate(returnUrl, { force: true });
  };
  const delivery = () => {
    const f = form.elements;
    const errs = {};
    if (!f.name.value.trim()) errs.name = 'Enter the recipient name.';
    if (!/^[0-9 +]{9,15}$/.test(f.phone.value.trim())) errs.phone = 'Enter a valid phone number.';
    if (!f.address.value.trim()) errs.address = 'Enter the street address.';
    form.querySelectorAll('[data-e]').forEach((e) => (e.textContent = errs[e.dataset.e] || ''));
    if (Object.keys(errs).length) return null;
    return { name: f.name.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim(), city: f.city.value };
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = delivery();
    if (d) finish('success', { delivery: d, method: form.elements.method.value });
  });
  qs('[data-decline]', form).onclick = () => finish('failed', { method: form.elements.method.value });
  qs('[data-cancel]', form).onclick = () => finish('cancelled');
  qs('[data-tamper]', form).onclick = () => {
    const d = delivery();
    if (d) finish('success', { delivery: d, method: form.elements.method.value, tamper: true });
  };
}
