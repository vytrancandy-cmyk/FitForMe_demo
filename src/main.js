import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './styles.css';
import { route, startRouter, navigate } from './core/router.js';
import { toast } from './core/ui.js';
import { refreshUser } from './core/state.js';
import { updateCartBadges } from './layout.js';
import * as api from './services/backend.js';

import { homePage } from './pages/home.js';
import { authPage, verifyPage, resetPage } from './pages/auth.js';
import { shopPage } from './pages/shop.js';
import { detailPage } from './pages/detail.js';
import { customisePage } from './pages/customise.js';
import { previewPage } from './pages/preview.js';
import { cartPage } from './pages/cart.js';
import { checkoutPage, resultPage } from './pages/checkout.js';
import { gatewayPage } from './pages/gateway.js';
import { mailboxPage } from './pages/mailbox.js';
import { infoPage, demoPage, notFoundPage } from './pages/info.js';
import { adminCataloguePage, adminOrdersPage, adminOrderDetailPage } from './pages/admin.js';

route(/^\/$/, homePage);
route(/^\/about$/, (ctx) => infoPage({ ...ctx, params: ['about'] }));
route(/^\/info\/([\w-]+)$/, infoPage);
route(/^\/auth$/, authPage);
route(/^\/verify$/, verifyPage);
route(/^\/reset$/, resetPage);
route(/^\/shop$/, shopPage);
route(/^\/garment\/([\w-]+)$/, detailPage);
route(/^\/customise$/, customisePage);
route(/^\/preview$/, previewPage);
route(/^\/cart$/, cartPage);
route(/^\/checkout$/, checkoutPage);
route(/^\/checkout\/result$/, resultPage);
route(/^\/gateway$/, gatewayPage);
route(/^\/mailbox$/, mailboxPage);
route(/^\/demo$/, demoPage);
route(/^\/admin\/?$/, () => navigate('#/admin/catalogue', { replace: true }));
route(/^\/admin\/catalogue$/, adminCataloguePage);
route(/^\/admin\/orders$/, adminOrdersPage);
route(/^\/admin\/orders\/([\w-]+)$/, adminOrderDetailPage);
route(/.*/, notFoundPage);

window.addEventListener('ffm:cart', updateCartBadges);
window.addEventListener('ffm:auth', (e) => {
  refreshUser();
  updateCartBadges();
  if (e.detail?.expired) toast('Your session ended after 60 minutes of inactivity. Please sign in again.');
});
// Close any open account menu when clicking elsewhere.
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu')) document.querySelectorAll('.menu-pop').forEach((p) => (p.hidden = true));
});
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-skip]')) {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }
});

(async () => {
  document.getElementById('app').innerHTML = '<div class="loading" role="status"><span class="spin"></span><span class="label-caps">Starting FitForMe…</span></div>';
  await api.init();
  refreshUser();
  startRouter();
})();
