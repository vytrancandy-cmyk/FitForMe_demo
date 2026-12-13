import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Loader2, Lock, ShieldAlert, XCircle } from 'lucide-react';
import { Logo } from '../components/navigation/Header';
import { MinimalFooter } from '../components/navigation/Footer';
import { EmptyState, Notice } from '../components/common/States';
import { DesignThumb } from '../components/products/DesignThumb';
import { Modal } from '../components/common/Modal';
import { INFO, InfoBody } from '../content/infoContent';
import { useAuth } from '../../controllers/context/AuthContext';
import { useUI } from '../../controllers/context/UIContext';
import { useDb } from '../../models/db';
import { STATUS_LABEL, createOrder, handleGatewayResult, type GatewayHandling } from '../../controllers/orderController';
import type { CartItem, Order } from '../../models/types';
import { formatDate, formatDateTime, formatVND } from '../../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { LanguageToggle, t, tn } from '../../i18n';

function Steps({ step }: { step: 1 | 2 | 3 }) {
  const labels = [t('Cart'), t('Delivery & payment'), t('Confirmation')];
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1" aria-label={t('Checkout progress')}>
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-2">
          {i > 0 && <span className="text-outline-variant" aria-hidden>/</span>}
          <span className={`label-caps ${i + 1 === step ? 'text-on-surface' : 'text-secondary'}`} aria-current={i + 1 === step ? 'step' : undefined}>
            {i + 1}. {l}
          </span>
        </li>
      ))}
    </ol>
  );
}

function CheckoutShell({ step, children }: { step: 1 | 2 | 3; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
        <div className="container-page flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2">
          <Logo />
          <Steps step={step} />
          <div className="flex items-center gap-4">
            <span className="label-micro hidden items-center gap-1.5 text-secondary md:flex">
              <Lock size={12} aria-hidden /> {t('Secure checkout')}
            </span>
            <LanguageToggle />
          </div>
        </div>
      </header>
      <main id="main" className="container-page flex-1 py-8 lg:py-12">
        {children}
      </main>
      <MinimalFooter secure />
    </div>
  );
}

function ItemsReview({ items, total }: { items: CartItem[]; total: number }) {
  return (
    <div className="border border-outline-variant bg-surface-container-lowest p-6">
      <h2 className="text-headline-md">{t('Review your order')}</h2>
      <ul className="mt-5 divide-y divide-outline-variant border-y border-outline-variant">
        {items.map((i) => (
          <li key={i.id} className="flex gap-4 py-4">
            <div className="h-20 w-20 shrink-0 border border-outline-variant bg-surface-container-low">
              <DesignThumb item={i} />
            </div>
            <div className="flex min-w-0 flex-1 justify-between gap-3 text-body-sm">
              <div className="min-w-0">
                <p className="font-medium">{t(i.garmentName)}</p>
                <p className="text-secondary">
                  {i.size} · {t(i.colourName)} · {t('Qty {n}', { n: i.quantity })}
                </p>
                <p className="text-secondary">{i.elements.length ? tn(i.elements.length, '{n} design element', '{n} design elements') : t('Plain garment')}</p>
              </div>
              <p className="shrink-0 font-medium">{formatVND(i.unitPrice * i.quantity)}</p>
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-5 flex flex-col gap-2 text-body-sm">
        <div className="flex justify-between">
          <dt className="text-secondary">{t('Subtotal')}</dt>
          <dd>{formatVND(total)}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-outline-variant pt-3">
          <dt className="label-caps">{t('Total')}</dt>
          <dd className="text-headline-md">{formatVND(total)}</dd>
        </div>
      </dl>
    </div>
  );
}

export default function CheckoutPage() {
  const { orderId } = useParams();
  return orderId ? <CheckoutResult orderId={orderId} /> : <CheckoutReview />;
}

function CheckoutReview() {
  useDocumentTitle(t('Checkout'));
  const { user } = useAuth();
  const items = useDb((s) => (user ? s.carts[user.id] : undefined)) ?? [];
  const navigate = useNavigate();
  const { toast } = useUI();
  const [redirecting, setRedirecting] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [agree, setAgree] = useState(false);
  const [agreeErr, setAgreeErr] = useState('');

  if (!user) {
    return (
      <CheckoutShell step={2}>
        <EmptyState title={t('Please sign in to check out')} action={<Link className="btn-primary" to="/auth?redirect=/checkout">{t('Sign in')}</Link>}>
          {t('FitForMe doesn’t support guest checkout.')}
        </EmptyState>
      </CheckoutShell>
    );
  }
  if (!items.length) {
    return (
      <CheckoutShell step={2}>
        <EmptyState title={t('Your cart is empty')} action={<Link className="btn-primary" to="/catalogue">{t('Go to catalogue')}</Link>} />
      </CheckoutShell>
    );
  }

  const total = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

  const proceed = () => {
    if (!agree) {
      setAgreeErr(t('Please confirm you have read the garment information, prices and terms of sale.'));
      return;
    }
    const res = createOrder(user.id);
    if (!res.ok) {
      if (res.reason === 'unverified') toast(t('You need to verify your email before placing an order.'), 'error');
      else if (res.reason === 'stock') toast(t('Some items are out of stock. No items have been reserved.'), 'error');
      navigate('/cart');
      return;
    }
    // FR-56: redirect to the gateway with order ID and total within 3 seconds
    setRedirecting(true);
    window.setTimeout(() => navigate(`/payment-gateway/${res.order.id}`), 1200);
  };

  return (
    <CheckoutShell step={2}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-2 border-b border-outline-variant pb-6">
        <h1 className="text-headline-m md:text-headline-lg">{t('Checkout')}</h1>
        <Link to="/cart" className="btn-text">{t('Back to cart')}</Link>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <section className="flex flex-col gap-6 lg:col-span-7" aria-labelledby="customer-title">
          <div className="border border-outline-variant bg-surface-container-lowest p-6">
            <h2 id="customer-title" className="text-headline-md">{t('Customer details')}</h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
              <div>
                <dt className="label-micro text-secondary">{t('Full name')}</dt>
                <dd className="mt-1">{user.fullName}</dd>
              </div>
              <div>
                <dt className="label-micro text-secondary">{t('Email')}</dt>
                <dd className="mt-1 break-all">{user.email}</dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-col gap-4 border border-primary bg-surface-container-lowest p-6">
            <h2 className="flex items-center gap-2 text-headline-md">
              <Lock size={18} aria-hidden /> {t('Delivery & payment')}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              {t('When you continue, you’ll be securely redirected to an external payment gateway to enter your delivery address and payment details. FitForMe never collects or stores your card number.')}
            </p>
            <p className="text-body-sm text-on-surface-variant">{t('Your order will be created as “Pending payment” and items will be held for 30 minutes.')}</p>
            <div>
              <label className="flex items-start gap-3 text-body-sm">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={agree} onChange={(e) => { setAgree(e.target.checked); setAgreeErr(''); }} aria-invalid={!!agreeErr} aria-describedby={agreeErr ? 'agree-err' : undefined} />
                <span>
                  {t('I have reviewed the garment information and prices and agree to the')}{' '}
                  <button type="button" className="underline" onClick={() => setTermsOpen(true)}>{t('terms of sale')}</button>.
                </span>
              </label>
              {agreeErr && <p id="agree-err" className="field-error">{agreeErr}</p>}
            </div>
            <button type="button" className="btn-primary w-full sm:w-auto" onClick={proceed} disabled={redirecting}>
              {redirecting ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <ExternalLink size={16} aria-hidden />}
              {redirecting ? t('Redirecting to payment gateway…') : t('Continue to payment gateway')}
            </button>
          </div>
        </section>
        <aside className="lg:col-span-5">
          <ItemsReview items={items} total={total} />
        </aside>
      </div>
      <Modal open={termsOpen} onClose={() => setTermsOpen(false)} title={t(INFO.terms.title)}>
        <div className="space-y-3 text-body-sm text-on-surface-variant"><InfoBody k="terms" /></div>
      </Modal>
    </CheckoutShell>
  );
}

function CheckoutResult({ orderId }: { orderId: string }) {
  const [params, setParams] = useSearchParams();
  const order = useDb((s) => s.orders.find((o) => o.id === orderId));
  const { user } = useAuth();
  const [handled, setHandled] = useState<GatewayHandling | null>(null);
  const done = useRef(false);
  useDocumentTitle(t('Payment result'));

  useEffect(() => {
    const result = params.get('result');
    const sig = params.get('sig');
    if (!result || done.current) return;
    done.current = true;
    setHandled(handleGatewayResult(orderId, result, sig ?? ''));
    setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!order || (user && order.userId !== user.id && user.role !== 'admin')) {
    return (
      <CheckoutShell step={3}>
        <EmptyState title={t('Order not found')} action={<Link className="btn-primary" to="/">{t('Back to home')}</Link>} />
      </CheckoutShell>
    );
  }

  if (handled?.kind === 'invalid-signature') {
    return (
      <CheckoutShell step={3}>
        <div className="mx-auto flex max-w-xl flex-col items-start gap-5 border border-error bg-surface-container-lowest p-8">
          <ShieldAlert size={32} className="text-error" aria-hidden />
          <h1 className="text-headline-md">{t('Payment result could not be verified')}</h1>
          <p className="text-body-sm text-on-surface-variant">
            {t('The result didn’t carry a valid signature from the payment gateway, so it was rejected. Order {id} is unchanged ({status}).', { id: order.id, status: t(STATUS_LABEL[order.status]) })}
          </p>
          <div className="flex flex-wrap gap-2">
            {order.status === 'Pending payment' && <Link className="btn-primary" to={`/payment-gateway/${order.id}`}>{t('Return to payment gateway')}</Link>}
            <Link className="btn-secondary" to="/cart">{t('Go to cart')}</Link>
          </div>
        </div>
      </CheckoutShell>
    );
  }

  return <OrderOutcome order={order} late={handled?.kind === 'late-payment-refunded'} />;
}

function OrderOutcome({ order, late }: { order: Order; late: boolean }) {
  if (order.status === 'Pending payment') {
    return (
      <CheckoutShell step={2}>
        <div className="mx-auto flex max-w-xl flex-col items-start gap-5 border border-outline-variant bg-surface-container-lowest p-8">
          <Loader2 size={28} className="animate-spin" aria-hidden />
          <h1 className="text-headline-md">{t('Order {id} is awaiting payment', { id: order.id })}</h1>
          <p className="text-body-sm text-on-surface-variant">{t('The order will be cancelled automatically if no payment result is received within 30 minutes of {time}.', { time: formatDateTime(order.createdAt) })}</p>
          <Link className="btn-primary" to={`/payment-gateway/${order.id}`}>{t('Continue payment')}</Link>
        </div>
      </CheckoutShell>
    );
  }
  if (order.status === 'Cancelled') {
    const expired = order.paymentStatus === 'Expired' || order.timeline.some((t) => t.source === 'Automatic expiry');
    return (
      <CheckoutShell step={3}>
        <div className="mx-auto flex max-w-xl flex-col items-start gap-5 border border-error bg-surface-container-lowest p-8" role="alert">
          <XCircle size={32} className="text-error" aria-hidden />
          <h1 className="text-headline-md">{t('Payment unsuccessful')}</h1>
          <p className="text-body-sm text-on-surface-variant">
            {expired
              ? t('Order {id} was cancelled because no payment result was received within 30 minutes. The items have been returned to stock.', { id: order.id })
              : t('Order {id} was cancelled and the items have been returned to stock.', { id: order.id })}{' '}
            {t('Your cart has been kept as it was.')}
          </p>
          {late && <Notice>{t('The payment arrived after the order expired. The order remains cancelled and a full refund request ({amount}) has been sent to the payment gateway.', { amount: formatVND(order.total) })}</Notice>}
          <Link className="btn-primary" to="/cart">{t('Back to cart')}</Link>
        </div>
      </CheckoutShell>
    );
  }
  return (
    <CheckoutShell step={3}>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <section className="flex flex-col items-start gap-6 border border-primary bg-surface-container-lowest p-8 lg:col-span-7" aria-labelledby="confirm-title">
          <CheckCircle2 size={36} aria-hidden />
          <div>
            <p className="label-caps text-secondary">{t('Thank you')}</p>
            <h1 id="confirm-title" className="mt-1 text-headline-m md:text-headline-lg">{t('Order placed')}</h1>
          </div>
          <dl className="grid w-full grid-cols-1 gap-px border border-outline-variant bg-outline-variant text-body-sm sm:grid-cols-3">
            <div className="bg-surface-container-lowest p-4">
              <dt className="label-micro text-secondary">{t('Order number')}</dt>
              <dd className="mt-1 font-semibold">#{order.id}</dd>
            </div>
            <div className="bg-surface-container-lowest p-4">
              <dt className="label-micro text-secondary">{t('Order date')}</dt>
              <dd className="mt-1 font-semibold">{formatDate(order.createdAt)}</dd>
            </div>
            <div className="bg-surface-container-lowest p-4">
              <dt className="label-micro text-secondary">{t('Total paid')}</dt>
              <dd className="mt-1 font-semibold">{formatVND(order.total)}</dd>
            </div>
          </dl>
          <p className="text-body-sm text-on-surface-variant">
            {tn(order.items.reduce((n, i) => n + i.quantity, 0), 'Your payment was verified by the payment gateway. Your {n} custom item is now queued for production. Your cart has been emptied.', 'Your payment was verified by the payment gateway. Your {n} custom items are now queued for production. Your cart has been emptied.')}
          </p>
          {order.shipping && (
            <p className="text-body-sm text-secondary">
              {t('Delivering to: {name}, {address}, {city}', { name: order.shipping.fullName, address: order.shipping.address, city: order.shipping.city })}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Link className="btn-primary" to="/">{t('Back to home')}</Link>
            <Link className="btn-secondary" to="/catalogue">{t('Continue shopping')}</Link>
          </div>
        </section>
        <aside className="lg:col-span-5">
          <ItemsReview items={order.items} total={order.total} />
        </aside>
      </div>
    </CheckoutShell>
  );
}
