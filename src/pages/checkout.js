// 3.8 Checkout review (UC-07 steps 1–4) and Order Confirmation / Payment result (steps 7–8, AF3–AF5).
import { shell } from '../layout.js';
import { esc, fmtVND, fmtDate, fmtDateTime, qs, sleep } from '../core/util.js';
import { toast, spinner, errorState, arrow } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { session, refreshUser } from '../core/state.js';
import { designThumb, colourById } from '../garments.js';
import * as api from '../services/backend.js';

const reviewTable = (items) => `<table class="review-table"><thead><tr><th></th><th>Item</th><th>Size</th><th>Colour</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th></tr></thead><tbody>
  ${items
    .map(
      (i) => `<tr><td><div class="mini">${designThumb(i)}</div></td><td><strong>${esc(i.name)}</strong><div class="label-micro muted">${i.design.elements.length} design element(s)</div></td>
      <td>${esc(i.size)}</td><td>${colourById(i.color).name}</td><td class="num">${i.qty}</td><td class="num tabular">${fmtVND(i.unitPrice)}</td><td class="num tabular">${fmtVND(i.lineTotal)}</td></tr>`
    )
    .join('')}</tbody></table>`;

export async function checkoutPage({ root }) {
  refreshUser();
  if (!session.user) return navigate('#/auth?tab=login&next=/cart', { replace: true });
  const main = shell(root, { header: 'checkout', footer: 'minimal', title: 'Review order', headerOpts: { step: 1 } });
  main.innerHTML = `<div class="container">${spinner('Preparing your order')}</div>`;
  let cart;
  try {
    cart = await api.getCart();
  } catch (e) {
    main.innerHTML = `<div class="container" style="padding-top:64px">${errorState(e.message)}</div>`;
    return;
  }
  if (!cart.items.length) return navigate('#/cart', { replace: true });
  main.innerHTML = `<div class="container" style="max-width:1200px">
    <div class="page-head"><div class="label-caps muted">Step 2 of 4</div><h1 class="display-md">Review your order</h1></div>
    <div class="cart-layout">
      <section>
        ${reviewTable(cart.items)}
        <div class="form-section"><h2 class="label-caps">Delivery &amp; payment</h2>
          <p class="body-sm muted" style="margin-top:8px">You'll enter your delivery address and payment details on our payment partner's secure page. FitForMe never sees or stores your card details.</p></div>
        <div class="form-section"><h2 class="label-caps">Terms of sale</h2>
          <ul class="body-sm muted" style="padding-left:18px;margin-top:8px">
            <li>Personalised garments are made to order and printed to your design.</li>
            <li>Stock is reserved for 30 minutes while you complete payment; unpaid orders are cancelled automatically.</li>
            <li>The live try-on is a visual preview only. Actual fit may differ.</li></ul>
          <p class="body-sm" style="margin-top:8px"><a class="link-btn" href="#/info/terms" target="_blank">Read the full Terms &amp; Conditions</a></p></div>
      </section>
      <aside class="summary">
        <h2 class="label-caps" style="margin-bottom:16px">Order total</h2>
        <div class="line"><span>Items</span><span>${cart.count}</span></div>
        <div class="line"><span>Delivery</span><span>Free</span></div>
        <div class="line total"><span>Total</span><span class="tabular">${fmtVND(cart.total)}</span></div>
        <button class="btn btn-block" style="margin-top:20px" data-pay>Place order &amp; pay ${arrow}</button>
        <a class="btn-text" href="#/cart" style="margin-top:16px">← Back to cart</a>
      </aside>
    </div></div>`;
  qs('[data-pay]', main).addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const ov = document.createElement('div');
    ov.className = 'redirecting';
    ov.innerHTML = `<div><div class="spin" style="margin:0 auto 20px;width:22px;height:22px"></div><div class="label-caps">Reserving stock &amp; creating your order…</div></div>`;
    document.body.appendChild(ov);
    try {
      const { orderId, redirectUrl } = await api.placeOrder();
      ov.querySelector('.label-caps').innerHTML = `Order ${esc(orderId)} created.<br/>Redirecting to secure payment…`;
      await sleep(500);
      navigate(redirectUrl, { force: true }); // FR-56: within 3 s
    } catch (err) {
      if (err.code === 'OUT_OF_STOCK') {
        sessionStorage.setItem('ffm.flagged', JSON.stringify(err.details.itemIds || []));
        sessionStorage.setItem('ffm.cartNotice', 'Some items are out of stock. Nothing was reserved and no order was created.');
      } else if (err.code === 'UNVERIFIED') sessionStorage.setItem('ffm.cartNotice', 'Please verify your email before placing an order.');
      else toast(err.message, 'error');
      navigate('#/cart', { force: true });
    } finally {
      ov.remove();
    }
  });
}

export async function resultPage({ root, query, isStale }) {
  refreshUser();
  const id = query.get('order');
  const main = shell(root, { header: 'checkout', footer: 'minimal', title: 'Order status', headerOpts: { step: 3 } });
  main.innerHTML = `<div class="container">${spinner('Checking payment result')}</div>`;
  let timer;
  const poll = async () => {
    let o;
    try {
      o = await api.getMyOrder(id);
    } catch (e) {
      main.innerHTML = `<div class="container" style="padding-top:64px">${errorState(e.message, 'Go to cart')}</div>`;
      qs('[data-retry]', main).addEventListener('click', () => navigate('#/cart'));
      return;
    }
    if (isStale()) return;
    if (o.status === 'Pending payment') {
      const rejected = o.paymentLog.some((l) => l.event.startsWith('Rejected'));
      main.innerHTML = `<div class="container result">
        <div class="mark">…</div><div class="label-caps muted">Order ${esc(o.id)}</div>
        <h1 class="display-md" style="margin:12px 0 16px">${rejected ? "We couldn't verify the payment result." : 'Waiting for payment confirmation…'}</h1>
        <p class="body-lg muted">${rejected ? 'The result we received failed its security check, so your order is unchanged and still awaiting payment. If you were charged, it will be refunded.' : 'This usually takes a few seconds.'}
          Unpaid orders are cancelled automatically at ${fmtDateTime(o.expiresAt)}.</p>
        <div style="display:flex;gap:10px;margin-top:32px;flex-wrap:wrap"><a class="btn btn-outline" href="#/cart">Back to cart</a></div></div>`;
      timer = setTimeout(poll, 1500);
      return;
    }
    if (o.status === 'Cancelled') {
      const expired = o.timeline.some((t) => t.source === 'Automatic expiry');
      main.innerHTML = `<div class="container result">
        <div class="mark" style="border-color:var(--error);color:var(--error)">✕</div><div class="label-caps muted">Order ${esc(o.id)}</div>
        <h1 class="display-md" style="margin:12px 0 16px">Payment unsuccessful</h1>
        <p class="body-lg muted">${expired ? 'We didn\'t receive your payment within 30 minutes, so the order was cancelled and the stock released.' : 'Your payment was declined or cancelled. The order has been cancelled and nothing was charged.'} Your cart has not changed.</p>
        ${o.refunds.length ? `<p class="body-sm" style="margin-top:12px">A payment received after cancellation has been refunded in full (${esc(o.refunds[0].id)}).</p>` : ''}
        <div style="display:flex;gap:10px;margin-top:32px;flex-wrap:wrap"><a class="btn" href="#/cart">Return to cart ${arrow}</a><a class="btn btn-outline" href="#/shop">Continue shopping</a></div></div>`;
      return;
    }
    // Confirmed (or later): confirmation page (FR-58)
    main.innerHTML = `<div class="container result">
      <div class="mark">✓</div><div class="label-caps muted">Payment received</div>
      <h1 class="display-md" style="margin:12px 0 16px">Thank you. Your order is confirmed.</h1>
      <p class="body-lg muted">We've started preparing your personalised garments.</p>
      <div class="kv"><div><div class="label-micro muted">Order ID</div><div class="headline-md">${esc(o.id)}</div></div>
        <div><div class="label-micro muted">Order date</div><div class="headline-md">${fmtDate(o.createdAt)}</div></div>
        <div><div class="label-micro muted">Total paid</div><div class="headline-md tabular">${fmtVND(o.total)}</div></div></div>
      ${reviewTable(o.items)}
      ${o.shipping ? `<p class="body-sm muted" style="margin-top:24px">Delivering to ${esc(o.shipping.name)}, ${esc(o.shipping.address)}, ${esc(o.shipping.city)}.</p>` : ''}
      <div style="display:flex;gap:10px;margin-top:40px;flex-wrap:wrap"><a class="btn" href="#/shop">Continue shopping ${arrow}</a></div></div>`;
    document.querySelector('.steps li:last-child')?.classList.add('active');
  };
  poll();
  return { cleanup: () => clearTimeout(timer) };
}
