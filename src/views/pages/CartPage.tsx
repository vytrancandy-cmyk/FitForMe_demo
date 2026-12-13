import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { AccountMenu, CartButton, Logo } from '../components/navigation/Header';
import { Footer } from '../components/navigation/Footer';
import { EmptyState, Notice } from '../components/common/States';
import { DesignThumb, designSummary } from '../components/products/DesignThumb';
import { useAuth } from '../../controllers/context/AuthContext';
import { useUI } from '../../controllers/context/UIContext';
import { getState, useDb } from '../../models/db';
import { MAX_QTY, availableFor, removeItem, setQuantity, validateQuantity } from '../../controllers/cartController';
import { outOfStockItems } from '../../controllers/orderController';
import { resendCooldownLeft, resendVerification } from '../../controllers/authController';
import type { CartItem } from '../../models/types';
import { formatVND } from '../../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { LanguageToggle, t, tn } from '../../i18n';

function CartHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <div className="flex items-center gap-2">
          <Link to="/catalogue" className="btn-text hidden sm:inline-flex">
            <ArrowLeft size={14} aria-hidden /> {t('Continue shopping')}
          </Link>
          <LanguageToggle />
          <AccountMenu />
          <CartButton />
        </div>
      </div>
    </header>
  );
}

export default function CartPage() {
  useDocumentTitle(t('Cart'));
  const { user } = useAuth();
  const items = useDb((s) => (user ? s.carts[user.id] : undefined)) ?? [];
  useDb((s) => s.garments); // re-render when stock changes
  const navigate = useNavigate();
  const { confirm, toast } = useUI();
  const [unverified, setUnverified] = useState(false);
  const [flagged, setFlagged] = useState<string[]>([]);

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col">
        <CartHeader />
        <main id="main" className="container-page flex-1 py-16">
          <EmptyState icon={<Lock size={32} />} title={t('Sign in to view your cart')} action={<Link to="/auth?redirect=/cart" className="btn-primary">{t('Sign in / Register')}</Link>}>
            {t('Your cart is saved to your account and restored next time you sign in.')}
          </EmptyState>
        </main>
        <Footer />
      </div>
    );
  }

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const unavailable = new Set([...flagged, ...items.filter((i) => { const a = availableFor(i); return !a.active || i.quantity > a.stock; }).map((i) => i.id)]);

  const onRemove = async (item: CartItem) => {
    const ok = await confirm({ title: t('Remove item from cart?'), message: t('{name} ({size}, {colour}) and its design will be removed from your cart.', { name: t(item.garmentName), size: item.size, colour: t(item.colourName) }), confirmLabel: t('Remove'), danger: true });
    if (ok) {
      removeItem(user.id, item.id);
      toast(t('Item removed from cart.'));
    }
  };

  const onPlaceOrder = () => {
    // UC-07 AF1: unverified e-mail stays in the cart, no stock reserved
    if (!user.verified) {
      setUnverified(true);
      return;
    }
    const bad = outOfStockItems(getState(), items);
    if (bad.length) {
      setFlagged(bad);
      toast(t('Some items are out of stock. Please remove them or reduce the quantity.'), 'error');
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <CartHeader />
      <main id="main" className="container-page flex-1 py-8 lg:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-2 border-b border-outline-variant pb-6">
          <h1 className="text-headline-m md:text-headline-lg">{t('Cart')}</h1>
          <p className="label-caps text-secondary">{tn(count, '{n} custom item', '{n} custom items')}</p>
        </div>

        {items.length === 0 ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <EmptyState icon={<ShoppingBag size={32} />} title={t('Your cart is empty')} action={<Link to="/catalogue" className="btn-primary">{t('Explore the catalogue')}</Link>}>
                {t('Choose a garment, design it your way and add it to your cart from the preview page.')}
              </EmptyState>
            </div>
            <Summary subtotal={0} disabled onPlace={onPlaceOrder} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            <section className="lg:col-span-8" aria-label={t('Items in cart')}>
              {unverified && <UnverifiedNotice userId={user.id} email={user.email} />}
              <ul className="divide-y divide-outline-variant border-y border-outline-variant">
                {items.map((item) => (
                  <CartRow key={item.id} item={item} userId={user.id} unavailable={unavailable.has(item.id)} onRemove={() => onRemove(item)} />
                ))}
              </ul>
            </section>
            <Summary subtotal={subtotal} disabled={false} onPlace={onPlaceOrder} />
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Summary({ subtotal, disabled, onPlace }: { subtotal: number; disabled: boolean; onPlace: () => void }) {
  return (
    <aside className="lg:col-span-4" aria-labelledby="summary-title">
      <div className="flex flex-col gap-5 border border-outline-variant bg-surface-container-lowest p-6 lg:sticky lg:top-24">
        <h2 id="summary-title" className="text-headline-md">{t('Order summary')}</h2>
        <dl className="flex flex-col gap-3 border-b border-outline-variant pb-5 text-body-sm">
          <div className="flex justify-between">
            <dt className="text-secondary">{t('Subtotal')}</dt>
            <dd>{formatVND(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-secondary">{t('Delivery')}</dt>
            <dd className="text-right text-secondary">{t('Set at payment gateway')}</dd>
          </div>
        </dl>
        <div className="flex items-baseline justify-between">
          <span className="label-caps">{t('Total')}</span>
          <span className="text-headline-md" aria-live="polite">{formatVND(subtotal)}</span>
        </div>
        <button type="button" className="btn-primary w-full" disabled={disabled} onClick={onPlace} aria-describedby={disabled ? 'empty-hint' : undefined}>
          {t('Place order')}
        </button>
        {disabled && <p id="empty-hint" className="text-body-sm text-secondary">{t('Add at least one item to place an order.')}</p>}
        <p className="flex items-center gap-2 text-body-sm text-secondary">
          <Lock size={14} aria-hidden /> {t('Payment via an external payment gateway')}
        </p>
      </div>
    </aside>
  );
}

function UnverifiedNotice({ userId, email }: { userId: string; email: string }) {
  const { toast } = useUI();
  const cooldown = resendCooldownLeft(userId);
  return (
    <Notice kind="error" className="mb-6">
      <div className="flex flex-1 flex-col gap-3">
        <p>
          {t('You need to verify {email} before placing an order. No items have been reserved.', { email })}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn-secondary min-h-10 border-on-error-container py-2 text-on-error-container"
            onClick={() => {
              const r = resendVerification(userId);
              toast(r.message, r.ok ? 'success' : 'error');
            }}
          >
            {cooldown > 0 ? t('Resend email') : t('Resend verification email')}
          </button>
          <Link to="/auth?tab=verify&redirect=/cart" className="btn-text min-h-10 text-on-error-container underline">{t('Open demo inbox')}</Link>
        </div>
      </div>
    </Notice>
  );
}

function CartRow({ item, userId, unavailable, onRemove }: { item: CartItem; userId: string; unavailable: boolean; onRemove: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const { stock, active } = availableFor(item);

  const commit = (raw: number) => {
    const err = validateQuantity(item, raw);
    if (err) {
      setError(err); // AF3: keep previous quantity
      setDraft(null);
      return;
    }
    setError('');
    setDraft(null);
    setQuantity(userId, item.id, raw);
  };

  return (
    <li className="grid grid-cols-[96px_1fr] gap-4 py-6 sm:grid-cols-[128px_1fr] sm:gap-6">
      <div className="aspect-square border border-outline-variant bg-surface-container-low">
        <DesignThumb item={item} />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row">
          <div className="min-w-0">
            <h2 className="text-body-lg font-medium">{t(item.garmentName)}</h2>
            <p className="text-body-sm text-on-surface-variant">
              {t('Size {s}', { s: item.size })} · {t(item.colourName)}
            </p>
            <p className="mt-1 text-body-sm text-secondary">{designSummary(item)}</p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="text-body-sm text-secondary">{t('Unit price {price}', { price: formatVND(item.unitPrice) })}</p>
            <p className="text-body-lg font-medium">{formatVND(item.unitPrice * item.quantity)}</p>
          </div>
        </div>
        <p className={`label-micro flex items-center gap-1.5 ${unavailable ? 'text-error' : 'text-secondary'}`}>
          <span className={`inline-block h-1.5 w-1.5 ${unavailable ? 'bg-error' : 'bg-secondary'}`} aria-hidden />
          {!active ? t('Unavailable — garment discontinued') : unavailable ? t('Insufficient stock — only {n} left', { n: stock }) : t('In stock')}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center" role="group" aria-label={t('Quantity of {name}', { name: t(item.garmentName) })}>
            <button type="button" className="icon-btn border border-outline-variant" aria-label={t('Decrease quantity')} onClick={() => commit(item.quantity - 1)}>
              <Minus size={14} />
            </button>
            <label htmlFor={`qty-${item.id}`} className="sr-only">{t('Quantity')}</label>
            <input
              id={`qty-${item.id}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_QTY}
              className="h-11 w-14 border-y border-outline-variant bg-surface-container-lowest text-center text-body-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              value={draft ?? item.quantity}
              aria-invalid={!!error}
              aria-describedby={error ? `qty-err-${item.id}` : undefined}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft !== null && commit(Number(draft))}
              onKeyDown={(e) => e.key === 'Enter' && draft !== null && commit(Number(draft))}
            />
            <button type="button" className="icon-btn border border-outline-variant" aria-label={t('Increase quantity')} onClick={() => commit(item.quantity + 1)}>
              <Plus size={14} />
            </button>
          </div>
          <button type="button" className="btn-text" onClick={onRemove}>
            <Trash2 size={14} aria-hidden /> {t('Remove')}
          </button>
        </div>
        {error && (
          <p id={`qty-err-${item.id}`} className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
