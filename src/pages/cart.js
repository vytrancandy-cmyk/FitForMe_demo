// 3.7 Shopping Cart (UC-06).
import { shell } from '../layout.js';
import { esc, fmtVND, qs, plural } from '../core/util.js';
import { toast, spinner, errorState, arrow } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { session } from '../core/state.js';
import { designThumb, colourById, TYPES } from '../garments.js';
import * as api from '../services/backend.js';

export async function cartPage({ root }) {
  const main = shell(root, { title: 'Your cart' });
  if (!session.user) {
    main.innerHTML = `<div class="container"><div class="page-head"><h1 class="display-md">Your cart</h1></div><div class="state-box"><p class="headline-md">Sign in to use your cart</p><p class="body-sm muted">Your cart is saved to your account so it's there next time you sign in.</p><a class="btn" href="#/auth?tab=login&next=/cart">Sign in or register ${arrow}</a></div></div>`;
    return;
  }
  const flagged = new Set(JSON.parse(sessionStorage.getItem('ffm.flagged') || '[]'));
  sessionStorage.removeItem('ffm.flagged');
  const notice = sessionStorage.getItem('ffm.cartNotice');
  sessionStorage.removeItem('ffm.cartNotice');
  const itemErrors = {};

  async function draw() {
    let cart;
    try {
      cart = await api.getCart();
    } catch (e) {
      main.innerHTML = `<div class="container" style="padding-top:64px">${errorState(e.message)}</div>`;
      qs('[data-retry]', main).addEventListener('click', draw);
      return;
    }
    const empty = !cart.items.length;
    const anyOos = cart.items.some((i) => i.outOfStock || flagged.has(i.id));
    main.innerHTML = `<div class="container">
      <div class="page-head row-between"><div><div class="label-caps muted">Cart</div><h1 class="display-md">Your cart</h1></div><a class="btn-text" href="#/shop">← Continue shopping</a></div>
      ${notice ? `<div class="form-error" role="alert">${esc(notice)}</div>` : ''}
      <div class="cart-layout">
        <section aria-label="Cart items">
          ${
            empty
              ? `<div class="state-box"><p class="headline-md">Your cart is empty</p><p class="body-sm muted">Design something you'll love wearing.</p><a class="btn" href="#/shop">Start customising ${arrow}</a></div>`
              : `<div class="rows-head label-caps" style="grid-template-columns:1fr auto"><span>${plural(cart.count, 'item')}</span><span>Subtotal</span></div>
                 ${cart.items.map(itemRow).join('')}`
          }
        </section>
        <aside class="summary" aria-label="Order summary">
          <h2 class="label-caps" style="margin-bottom:16px">Summary</h2>
          <div class="line"><span>Subtotal</span><span class="tabular">${fmtVND(cart.total)}</span></div>
          <div class="line"><span>Delivery</span><span>Free</span></div>
          <div class="line muted"><span>VAT</span><span>Included</span></div>
          <div class="line total"><span>Total</span><span class="tabular">${fmtVND(cart.total)}</span></div>
          <div class="form-error" data-verify hidden></div>
          <button class="btn btn-block" style="margin-top:20px" data-place ${empty ? 'disabled aria-disabled="true"' : ''}>Place order ${arrow}</button>
          ${anyOos ? '<p class="body-sm warn" style="margin-top:12px">Some items are out of stock. Remove them or reduce the quantity to continue.</p>' : ''}
          <p class="label-micro muted" style="margin-top:16px">Payment is completed securely on our payment partner's page.</p>
        </aside>
      </div></div>`;
    bind(cart);
  }

  const itemRow = (i) => {
    const oos = i.outOfStock || flagged.has(i.id);
    const err = itemErrors[i.id];
    return `<article class="cart-item" data-item="${i.id}">
      <div class="thumb">${designThumb(i)}</div>
      <div>
        <h3 class="headline-md">${esc(i.name)}</h3>
        <div class="body-sm muted">${TYPES[i.type].label} · ${colourById(i.color).name} · Size ${esc(i.size)}</div>
        <div class="body-sm muted">${i.design.elements.length ? plural(i.design.elements.length, 'design element') : 'Plain garment'} · ${fmtVND(i.unitPrice)} each</div>
        ${oos ? `<div style="margin-top:8px"><span class="tag tag-err">Out of stock</span> <span class="body-sm muted">${i.inactive ? 'No longer available — please remove it.' : i.available ? `Only ${i.available} available — reduce the quantity or remove it.` : 'Remove it or check back later.'}</span></div>` : ''}
        <div style="display:flex;gap:20px;align-items:center;margin-top:16px;flex-wrap:wrap">
          <div class="qty" role="group" aria-label="Quantity for ${esc(i.name)}">
            <button data-step="-1" aria-label="Decrease quantity">−</button>
            <input type="number" inputmode="numeric" min="1" max="10" value="${i.qty}" data-qty aria-label="Quantity"/>
            <button data-step="1" aria-label="Increase quantity">+</button>
          </div>
          <button class="btn-text muted" data-remove>Remove</button>
        </div>
        ${err ? `<p class="err-text" role="alert">${esc(err)}</p>` : ''}
      </div>
      <div class="sub"><span class="headline-md tabular">${fmtVND(i.lineTotal)}</span></div>
    </article>`;
  };

  function bind(cart) {
    main.querySelectorAll('[data-item]').forEach((row) => {
      const id = row.dataset.item;
      const item = cart.items.find((x) => x.id === id);
      const input = qs('[data-qty]', row);
      const setQty = async (q) => {
        delete itemErrors[id];
        row.style.opacity = '0.5';
        try {
          await api.updateCartQty(id, q);
          flagged.delete(id);
        } catch (e) {
          itemErrors[id] = e.message; // keep previous quantity (FR-49)
        }
        draw();
      };
      row.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => setQty(item.qty + +b.dataset.step)));
      input.addEventListener('change', () => setQty(input.value === '' ? NaN : Number(input.value)));
      qs('[data-remove]', row).addEventListener('click', async () => {
        row.style.opacity = '0.4';
        await api.removeCartItem(id);
        toast(`${item.name} removed from your cart.`);
        draw();
      });
    });
    qs('[data-place]', main)?.addEventListener('click', () => {
      if (!session.user?.verified && !api.currentUser()?.verified) {
        const box = qs('[data-verify]', main);
        box.hidden = false;
        box.style.marginTop = '16px';
        box.innerHTML = `Please verify your email before placing an order. <button class="link-btn" data-rs>Resend email</button> · <a class="link-btn" href="#/mailbox" target="_blank" rel="noopener">Open inbox</a>`;
        qs('[data-rs]', box).addEventListener('click', async () => {
          try {
            await api.resendVerification();
            toast('Verification email sent.', 'success');
          } catch (e) {
            toast(e.message, 'error');
          }
        });
        return;
      }
      navigate('#/checkout');
    });
  }

  main.innerHTML = `<div class="container">${spinner('Loading cart')}</div>`;
  draw();
}
