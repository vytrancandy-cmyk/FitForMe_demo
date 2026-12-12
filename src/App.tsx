import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import CataloguePage from './pages/CataloguePage';
import GarmentDetailsPage from './pages/GarmentDetailsPage';
import CustomisePage from './pages/CustomisePage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import PaymentGatewayPage from './pages/PaymentGatewayPage';
import NotFoundPage from './pages/NotFoundPage';
import { AdminGuard } from './components/admin/AdminLayout';
import { expirePendingOrders } from './services/orderService';
import { Spinner } from './components/common/States';
import { useLang } from './i18n';

// Heavy screens (three.js, admin tools) are loaded on demand.
const PreviewPage = lazy(() => import('./pages/PreviewPage'));
const AdminCataloguePage = lazy(() => import('./pages/admin/AdminCataloguePage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));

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
