import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import HomePage from './views/pages/HomePage';
import AuthPage from './views/pages/AuthPage';
import CataloguePage from './views/pages/CataloguePage';
import GarmentDetailsPage from './views/pages/GarmentDetailsPage';
import CustomisePage from './views/pages/CustomisePage';
import CartPage from './views/pages/CartPage';
import CheckoutPage from './views/pages/CheckoutPage';
import PaymentGatewayPage from './views/pages/PaymentGatewayPage';
import NotFoundPage from './views/pages/NotFoundPage';
import { AdminGuard } from './views/components/admin/AdminLayout';
import { expirePendingOrders } from './controllers/orderController';
import { Spinner } from './views/components/common/States';
import { useLang } from './i18n';

// Heavy screens (three.js, admin tools) are loaded on demand.
const PreviewPage = lazy(() => import('./views/pages/PreviewPage'));
const AdminCataloguePage = lazy(() => import('./views/pages/admin/AdminCataloguePage'));
const AdminOrdersPage = lazy(() => import('./views/pages/admin/AdminOrdersPage'));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  // FR-60: pending orders without a payment result for 30 minutes are cancelled automatically.
  useEffect(() => {
    expirePendingOrders();
    const t = window.setInterval(expirePendingOrders, 30000);
    return () => window.clearInterval(t);
  }, []);

  // NFR-14: re-render every screen in the chosen language.
  const { lang } = useLang();

  return (
    <>
      <ScrollManager />
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Spinner /></div>}>
      <Routes key={lang}>
        <Route path="/" element={<HomePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/catalogue" element={<CataloguePage />} />
        <Route path="/garments/:id" element={<GarmentDetailsPage />} />
        <Route path="/customise" element={<CustomisePage />} />
        <Route path="/preview" element={<PreviewPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/checkout/:orderId" element={<CheckoutPage />} />
        <Route path="/payment-gateway/:orderId" element={<PaymentGatewayPage />} />
        <Route path="/admin" element={<Navigate to="/admin/catalogue" replace />} />
        <Route path="/admin/catalogue" element={<AdminGuard><AdminCataloguePage /></AdminGuard>} />
        <Route path="/admin/orders" element={<AdminGuard><AdminOrdersPage /></AdminGuard>} />
        <Route path="/admin/orders/:orderId" element={<AdminGuard><AdminOrdersPage /></AdminGuard>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
    </>
  );
}
