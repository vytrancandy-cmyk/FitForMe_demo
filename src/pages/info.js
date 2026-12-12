// About / help / policy pages, the Demo tools page, and 404.
import { shell } from '../layout.js';
import { esc, fmtVND, fmtDateTime } from '../core/util.js';
import { toast, confirmDialog, arrow } from '../core/ui.js';
import { navigate } from '../core/router.js';
import * as api from '../services/backend.js';
import { DEMO_ACCOUNTS } from '../services/seed.js';
import { Inventory } from '../services/inventory.js';
import { PaymentGateway } from '../services/paymentGateway.js';

const PAGES = {
  about: {
    title: 'About FitForMe',
    body: `<p>FitForMe is a web platform for Vietnamese Gen Z shoppers to personalise garments online. Customise a base garment with your own text, images and patches, inspect the finished design on a rotatable 3D model under different lighting, and try it on through your device camera before placing an order.</p>
    <p>Our goal is simple: fewer surprises at delivery. When you can see exactly what you are buying, you are more confident and less likely to return it.</p>
    <h2 class="headline-md">What we don't do</h2>
    <ul><li>We don't measure your body or guarantee physical fit — the camera try-on shows how a design looks, not how a garment fits.</li><li>We don't store your card details. Payments are handled by our external payment partner.</li><li>Every order requires a registered, verified account.</li></ul>`,
  },
  howto: {
    title: 'How live try-on works',
    body: `<p>From the 3D preview, choose <strong>Try on with camera</strong>. We explain how processing works and ask for your consent before your browser asks for camera permission.</p>
    <h2 class="headline-md">On-device only</h2><p>Camera frames are analysed on your device to find the body areas the garment covers and are discarded immediately. No frame is recorded, stored or uploaded.</p>
    <h2 class="headline-md">Getting a good result</h2><ul><li>T-shirts and hoodies: keep your shoulders to hips in view.</li><li>Trousers: keep your waist to ankles in view.</li><li>Jumpsuits: keep your shoulders to ankles in view.</li><li>Use good, even lighting and stand about 2 m from the camera.</li></ul>
    <p><strong>Preview only. Actual fit may differ.</strong></p>`,
  },
  faq: {
    title: 'FAQ',
    body: `<h2 class="headline-md">Is my design saved?</h2><p>Your design is kept for this browser session only. If you leave the design tool for the catalogue, you'll be asked to confirm before it is discarded.</p>
    <h2 class="headline-md">Which files can I upload?</h2><p>PNG or JPG images up to 10 MB.</p>
    <h2 class="headline-md">How much does customisation cost?</h2><p>Each text element adds ${fmtVND(30000)}, each image ${fmtVND(50000)} and each patch ${fmtVND(40000)} to the garment's base price.</p>
    <h2 class="headline-md">Can I check out as a guest?</h2><p>No. You can browse, customise, preview and try on as a guest, but you need a verified account to use the cart and place an order.</p>
    <h2 class="headline-md">Can I cancel my order?</h2><p>Contact us before printing starts. Confirmed orders cancelled by the store are refunded in full.</p>`,
  },
  privacy: {
    title: 'Privacy Policy',
    body: `<p>FitForMe processes personal data in line with Vietnam's Law on Personal Data Protection No. 91/2025/QH15. We collect your name, email address and order details only after you give explicit consent at registration.</p>
    <h2 class="headline-md">Camera</h2><p>The camera is only turned on after you consent. Frames are processed on your device and never recorded, stored or uploaded. The camera turns off within one second of leaving try-on.</p>
    <h2 class="headline-md">Payments</h2><p>We never capture, store or transmit payment card data. All payment details are entered on our payment partner's page.</p>
    <h2 class="headline-md">Security</h2><p>All traffic uses HTTPS. Passwords are stored only as salted hashes. Personal data is encrypted at rest.</p>`,
  },
  terms: {
    title: 'Terms & Conditions of Sale',
    body: `<p>In line with the Law on E-Commerce No. 122/2025/QH15, garment details, price and these terms are shown before you place an order.</p>
    <ul><li>Prices are in Vietnamese dong (VND) and include VAT. Delivery within Vietnam is free.</li><li>Personalised garments are made to order. Because they are printed to your design, they can't be returned for change of mind, but faulty items are replaced free of charge.</li><li>An order is confirmed only once our payment partner confirms payment. Unpaid orders are cancelled automatically after 30 minutes.</li><li>The live try-on is a visual preview only. Actual fit may differ.</li><li>You must own or have permission to use any image you upload.</li></ul>`,
  },
};

export function infoPage({ root, params }) {
  const p = PAGES[params[0]];
  if (!p) return notFoundPage({ root });
  const main = shell(root, { title: p.title });
  main.innerHTML = `<div class="container"><div class="page-head"><div class="label-caps muted">FitForMe</div><h1 class="display-md">${p.title}</h1></div><div class="prose">${p.body}</div>
  <div style="margin-top:48px"><a class="btn" href="#/shop">Start customising ${arrow}</a></div></div>`;
}

export function notFoundPage({ root }) {
  const main = shell(root, { title: 'Not found' });
  main.innerHTML = `<div class="container"><div class="page-head"><div class="label-caps muted">404</div><h1 class="display-md">This page doesn't exist.</h1><p class="body-lg muted" style="margin:16px 0 32px">The link may be broken or the page may have moved.</p><a class="btn" href="#/">Back to Home</a></div></div>`;
}

/** Demo tools: accounts, simulated-service state and switches to exercise alternative flows. */
export function demoPage({ root }) {
  const main = shell(root, { title: 'Demo tools' });
  const draw = () => {
    const st = api.settings();
    const inv = Inventory.log().slice(0, 8);
    const refunds = PaymentGateway.refunds().slice(0, 6);
    main.innerHTML = `<div class="container">
    <div class="page-head"><div class="label-caps muted">Prototype</div><h1 class="display-md">Demo tools</h1>
      <p class="body-lg muted" style="max-width:760px;margin-top:16px">This is a frontend-only prototype. FitForMe's server logic and its external services — Email Service, Payment Gateway, Inventory System and the Live Camera / AR SDK — are simulated in your browser and stored in localStorage.</p></div>
    <div class="demo-grid">
      <div class="panel"><h3 class="headline-md">Test accounts</h3>
        <table class="dims"><thead><tr><th>Email</th><th>Password</th><th>Role</th></tr></thead><tbody>
        ${DEMO_ACCOUNTS.map((a) => `<tr><td>${esc(a.email)}</td><td><code class="inline">${esc(a.password)}</code></td><td>${a.role}${a.verified ? '' : ' (unverified)'}</td></tr>`).join('')}
        </tbody></table>
        <p class="body-sm muted" style="margin-top:12px">Registering with an address containing <code class="inline">+fail</code> simulates an account-creation failure.</p></div>
      <div class="panel"><h3 class="headline-md">Email Service</h3><p class="body-sm muted">Verification and password-reset emails are delivered to a mock inbox.</p><a class="btn btn-sm" style="margin-top:16px" href="#/mailbox" target="_blank" rel="noopener">Open mock inbox ${arrow}</a></div>
      <div class="panel"><h3 class="headline-md">Payment Gateway</h3>
        <p class="body-sm muted">Unpaid orders are cancelled after this many minutes (SRS: 30). Lower it to demo expiry and late-payment refunds.</p>
        <label class="field" style="margin-top:12px"><span class="label-caps">Payment timeout (minutes)</span>
          <select class="select" data-timeout>${[1, 2, 5, 30].map((m) => `<option ${m === st.paymentTimeoutMin ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <h4 class="label-caps muted" style="margin-top:20px">Recent refunds</h4>
        <div class="body-sm">${refunds.length ? refunds.map((r) => `<div>${esc(r.orderId)} · ${fmtVND(r.amount)} · ${r.status}</div>`).join('') : '<span class="muted">None yet</span>'}</div></div>
      <div class="panel"><h3 class="headline-md">Inventory System</h3><p class="body-sm muted">Official stock lives in the simulated Inventory System. Latest operations:</p>
        <div class="body-sm" style="margin-top:10px">${inv.length ? inv.map((l) => `<div>${fmtDateTime(l.at)} · ${l.op} · ${esc(l.ref || l.garmentId || '')}</div>`).join('') : '<span class="muted">No operations yet</span>'}</div></div>
      <div class="panel"><h3 class="headline-md">Failure switches</h3>
        <button class="btn btn-outline btn-sm" data-failcat>Fail next catalogue load</button>
        <p class="body-sm muted" style="margin-top:12px">The try-on page has its own switches for tracking loss, low light and low frame rate. The payment page can send a result with an invalid signature.</p></div>
      <div class="panel"><h3 class="headline-md">Access log</h3><p class="body-sm muted">Denied admin access attempts (NFR-08).</p>
        <div class="body-sm" style="margin-top:10px">${api.accessLog().slice(0, 6).map((l) => `<div>${fmtDateTime(l.at)} · ${esc(l.account)} · ${esc(l.page)}</div>`).join('') || '<span class="muted">None</span>'}</div></div>
      <div class="panel"><h3 class="headline-md">Reset</h3><p class="body-sm muted">Restore all demo data (accounts, catalogue, stock, orders, emails).</p><button class="btn btn-danger btn-sm" style="margin-top:16px" data-reset>Reset demo data</button></div>
    </div></div>`;
    main.querySelector('[data-timeout]').addEventListener('change', (e) => {
      api.setPaymentTimeout(e.target.value);
      toast(`Payment timeout set to ${e.target.value} minute(s) for new orders.`);
    });
    main.querySelector('[data-failcat]').addEventListener('click', () => {
      localStorage.setItem('ffm.demo.failCatalogue', '1');
      toast('The next catalogue load will fail.');
    });
    main.querySelector('[data-reset]').addEventListener('click', async () => {
      if (!(await confirmDialog('Reset demo data?', 'All accounts, carts, orders and emails created in this browser will be deleted and the seed data restored.', 'Reset', true))) return;
      await api.resetDemo();
      toast('Demo data reset.');
      navigate('#/', { force: true });
    });
  };
  draw();
}
