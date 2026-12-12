// Shared page chrome: customer header/footer variants (UI guideline §3) and the admin shell (§4).
import { esc, qs } from './core/util.js';
import { session, refreshUser } from './core/state.js';
import { navigate, currentRoute } from './core/router.js';
import { toast } from './core/ui.js';
import * as api from './services/backend.js';
import { EmailService } from './services/emailService.js';

const cartLink = () =>
  `<a class="nav-link cart-link" href="#/cart" aria-label="Cart, ${api.cartCount()} items">Cart <span class="count" data-cart-count>${api.cartCount()}</span></a>`;

function accountMenu() {
  const u = session.user;
  const next = encodeURIComponent(currentRoute().hash.slice(1));
  if (!u) return `<a class="nav-link" href="#/auth?tab=login&next=${next}">Sign in</a><a class="nav-link hide-sm" href="#/auth?tab=register&next=${next}">Register</a>`;
  const unread = EmailService.unreadFor(u.email);
  return `<div class="menu">
    <button class="nav-link menu-btn" aria-haspopup="true" aria-expanded="false" data-menu>${esc(u.name.split(' ').slice(-1)[0])} <span aria-hidden="true">▾</span></button>
    <div class="menu-pop" role="menu" hidden>
      <div class="menu-head"><div class="body-sm strong">${esc(u.name)}</div><div class="label-micro muted">${esc(u.email)}</div>
        <div class="label-micro ${u.verified ? '' : 'warn'}">${u.verified ? 'Email verified' : 'Email not verified'}</div></div>
      ${u.role === 'admin' ? '<a role="menuitem" href="#/admin/catalogue">Admin dashboard</a>' : ''}
      ${!u.verified ? '<button role="menuitem" data-resend>Resend verification email</button>' : ''}
      <a role="menuitem" href="#/mailbox" target="_blank" rel="noopener">Mock email inbox${unread ? ` (${unread})` : ''}</a>
      <button role="menuitem" data-logout>Sign out</button>
    </div>
  </div>`;
}

function verifyBanner() {
  const u = session.user;
  if (!u || u.verified || u.role === 'admin') return '';
  return `<div class="banner" role="note"><div class="container banner-in">
    <span class="body-sm">Verify your email to place orders. We sent a link to <strong>${esc(u.email)}</strong>.</span>
    <span class="banner-actions"><a class="label-caps" href="#/mailbox" target="_blank" rel="noopener">Open mock inbox</a><button class="label-caps link-btn" data-resend>Resend email</button></span>
  </div></div>`;
}

export function header(variant = 'full', o = {}) {
  const brand = `<a class="brand" href="#/" aria-label="FitForMe home">FitForMe</a>`;
  if (variant === 'minimal')
    return `<header class="site-header slim"><div class="container hdr">${brand}<span></span><div class="hdr-actions"><a class="nav-link" href="#/">← Back to Home</a></div></div></header>`;
  if (variant === 'checkout') {
    const steps = ['Cart', 'Review', 'Payment', 'Confirmation'];
    return `<header class="site-header slim"><div class="container hdr">${brand}
      <ol class="steps" aria-label="Checkout progress">${steps.map((s, i) => `<li class="${i < o.step ? 'done' : i === o.step ? 'active' : ''}" ${i === o.step ? 'aria-current="step"' : ''}><span>${String(i + 1).padStart(2, '0')}</span> ${s}</li>`).join('')}</ol>
      <div class="hdr-actions"><span class="label-micro muted">🔒 Secure checkout</span></div></div></header>`;
  }
  if (variant === 'editor' || variant === 'preview')
    return `<header class="site-header slim"><div class="container hdr">
      <div class="hdr-left">${brand}<a class="nav-link back-link" href="${esc(o.back.href)}">← ${esc(o.back.label)}</a></div>
      <div class="hdr-title label-caps">${esc(o.title || '')}</div>
      <div class="hdr-actions">${variant === 'preview' ? accountMenu() : ''}${cartLink()}</div></div></header>`;
  return `<header class="site-header"><div class="container hdr">
      ${brand}
      <nav class="hdr-nav" aria-label="Primary">
        <a class="nav-link" href="#/" data-nav="/">Home</a><a class="nav-link" href="#/shop" data-nav="/shop">Shop</a><a class="nav-link" href="#/about" data-nav="/about">About Us</a>
      </nav>
      <div class="hdr-actions">
        <form class="hdr-search" role="search" data-search><label class="sr-only" for="hdr-q">Search garments</label><input id="hdr-q" type="search" placeholder="Search" autocomplete="off"/></form>
        ${accountMenu()}${cartLink()}
        <button class="nav-link menu-toggle" aria-label="Open menu" aria-expanded="false" data-mobile>Menu</button>
      </div>
    </div>${verifyBanner()}</header>`;
}

export function footer(variant = 'full') {
  const year = new Date().getFullYear();
  const bottom = `<div class="container foot-bottom label-micro"><span>© ${year} FitForMe. All rights reserved.</span><span class="foot-links"><a href="#/info/privacy">Privacy Policy</a><a href="#/info/terms">Terms &amp; Conditions</a><a href="#/demo">Demo tools</a></span></div>`;
  if (variant === 'none') return '';
  if (variant === 'minimal') return `<footer class="site-footer minimal">${bottom}</footer>`;
  return `<footer class="site-footer">
    <div class="container foot-grid">
      <div><div class="brand">FitForMe</div><p class="body-sm muted">Personalised garments for Vietnam's Gen Z. Design it, see it in 3D, try it on with your camera, then order with confidence.</p></div>
      <div><h2 class="label-caps muted">Quick links</h2><a href="#/shop">Shop all</a><a href="#/shop?type=tshirt">T-shirts</a><a href="#/shop?type=hoodie">Hoodies</a><a href="#/shop?type=trousers">Trousers</a><a href="#/shop?type=jumpsuit">Jumpsuits</a></div>
      <div><h2 class="label-caps muted">Help</h2><a href="#/info/faq">FAQ</a><a href="#/info/howto">How try-on works</a><a href="#/info/privacy">Camera &amp; privacy</a><a href="#/info/terms">Terms of sale</a></div>
      <div><h2 class="label-caps muted">Simulated services</h2><a href="#/mailbox" target="_blank" rel="noopener">Email Service – inbox</a><a href="#/demo">Payment Gateway &amp; Inventory</a><a href="#/demo">Demo accounts &amp; tools</a></div>
      <div><h2 class="label-caps muted">Social</h2><a href="#/about">Instagram</a><a href="#/about">TikTok</a><a href="#/about">Facebook</a></div>
    </div>${bottom}</footer>`;
}

/** Render the page chrome and return <main>. */
export function shell(root, { header: hv = 'full', footer: fv = hv === 'full' ? 'full' : 'minimal', title, headerOpts = {}, mainClass = '' } = {}) {
  refreshUser();
  root.innerHTML = `${header(hv, headerOpts)}<main id="main" tabindex="-1" class="main ${mainClass}"></main>${footer(fv)}`;
  document.title = title ? `${title} – FitForMe` : 'FitForMe – Wear your creativity';
  const path = currentRoute().path;
  root.querySelectorAll('[data-nav]').forEach((a) => a.dataset.nav === path && a.setAttribute('aria-current', 'page'));
  bindHeader(root);
  return root.querySelector('main');
}

function bindHeader(root) {
  const search = qs('[data-search]', root);
  search?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = qs('input', search).value.trim();
    navigate(`#/shop${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  });
  const btn = qs('[data-menu]', root);
  const pop = qs('.menu-pop', root);
  btn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = pop.hidden;
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  });
  qs('[data-mobile]', root)?.addEventListener('click', (e) => {
    const h = root.querySelector('.site-header');
    const open = h.classList.toggle('nav-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  root.querySelectorAll('[data-logout]').forEach((b) =>
    b.addEventListener('click', async () => {
      await api.logout();
      toast('You have been signed out.');
      navigate('#/', { force: true });
    })
  );
  root.querySelectorAll('[data-resend]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api.resendVerification();
        toast('Verification email sent. Check the mock inbox.', 'success');
      } catch (e) {
        toast(e.message, 'error');
      }
    })
  );
  // Guests have no cart (registered customers only, UC-06) – route them to sign in.
  root.querySelectorAll('.cart-link').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (!session.user) {
        e.preventDefault();
        toast('Sign in or register to use your cart.');
        navigate('#/auth?tab=login&next=/cart');
      }
    })
  );
}

export function updateCartBadges() {
  const n = api.cartCount();
  document.querySelectorAll('[data-cart-count]').forEach((el) => (el.textContent = n));
  document.querySelectorAll('.cart-link').forEach((el) => el.setAttribute('aria-label', `Cart, ${n} items`));
}
