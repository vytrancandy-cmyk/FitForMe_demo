import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, CreditCard, Landmark, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { TextField } from '../components/forms/PasswordField';
import { Notice } from '../components/common/States';
import { useDb } from '../services/db';
import { saveShipping, signGatewayResult, simulateTimeout, PAYMENT_TIMEOUT_MS, type GatewayOutcome } from '../services/orderService';
import { formatVND, formatDateTime } from '../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/**
 * SIMULATED external Payment Gateway (not part of FitForMe). In production this is a third-party
 * hosted page: it collects delivery + payment details and calls FitForMe back with a signed result.
 */
export default function PaymentGatewayPage() {
  useDocumentTitle('Payment gateway (simulated)');
  const { orderId = '' } = useParams();
  const order = useDb((s) => s.orders.find((o) => o.id === orderId));
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: order?.customerName ?? '', phone: '', address: '', city: '' });
  const [method, setMethod] = useState('domestic');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const back = (outcome: GatewayOutcome, tamper = false) => {
    setBusy(true);
    const sig = tamper ? 'forged-signature' : signGatewayResult(orderId, outcome);
    window.setTimeout(() => navigate(`/checkout/${orderId}?result=${outcome}&sig=${sig}`), 700);
  };

  const pay = (e: FormEvent, outcome: GatewayOutcome) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.fullName.trim()) errs.fullName = 'Please enter the recipient’s full name.';
    if (!/^(0|\+84)\d{9,10}$/.test(form.phone.replace(/\s/g, ''))) errs.phone = 'Invalid phone number (e.g. 0901234567).';
    if (!form.address.trim()) errs.address = 'Please enter an address.';
    if (!form.city.trim()) errs.city = 'Please enter a province / city.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    saveShipping(orderId, form);
    back(outcome);
  };

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="min-h-screen bg-[#eef1f5] text-[#14213d]">
      <div className="border-b border-dashed border-[#14213d]/30 bg-[#fff7d6] px-4 py-2 text-center text-body-sm">
        This is a <strong>simulated payment gateway</strong> for the interface demo — no real transactions take place and no card details are entered.
      </div>
      <header className="bg-[#14213d] text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <span className="flex items-center gap-2 text-headline-md">
            <ShieldCheck size={22} aria-hidden /> DemoPay Gateway
          </span>
          <span className="flex items-center gap-1.5 text-body-sm opacity-80">
            <Lock size={14} aria-hidden /> Secure connection
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        {!order ? (
          <Notice kind="error">No transaction found for order {orderId}.</Notice>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-5">
            <aside className="rounded-sm bg-white p-5 md:order-2 md:col-span-2">
              <p className="text-body-sm opacity-70">Merchant</p>
              <p className="text-body-lg font-semibold">FitForMe Studio</p>
              <dl className="mt-4 space-y-2 text-body-sm">
                <div className="flex justify-between gap-2">
                  <dt className="opacity-70">Order number</dt>
                  <dd className="font-medium">{order.id}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="opacity-70">Created</dt>
                  <dd className="text-right">{formatDateTime(order.createdAt)}</dd>
                </div>
                <div className="flex justify-between gap-2 border-t pt-2">
                  <dt className="opacity-70">Amount</dt>
                  <dd className="text-headline-md">{formatVND(order.total)}</dd>
                </div>
              </dl>
              <p className="mt-4 flex items-center gap-2 text-body-sm opacity-70">
                <Clock size={14} aria-hidden /> Transaction expires after {PAYMENT_TIMEOUT_MS / 60000} minutes
              </p>
            </aside>

            <section className="rounded-sm bg-white p-5 md:order-1 md:col-span-3">
              {order.status !== 'Pending payment' ? (
                <div className="flex flex-col gap-4">
                  <h1 className="text-headline-md">This transaction is no longer valid</h1>
                  <p className="text-body-sm">This order is no longer “Pending payment”.</p>
                  {order.status === 'Cancelled' && order.refundRequests.length === 0 && (
                    <button type="button" className="btn rounded-sm bg-[#14213d] text-white hover:opacity-80" onClick={() => back('success')} disabled={busy}>
                      Simulate late payment
                    </button>
                  )}
                  <button type="button" className="btn rounded-sm border border-[#14213d]" onClick={() => navigate(`/checkout/${order.id}`)}>
                    Return to FitForMe
                  </button>
                </div>
              ) : (
                <form noValidate onSubmit={(e) => pay(e, 'success')} className="flex flex-col gap-4">
                  <h1 className="text-headline-md">Delivery details</h1>
                  <TextField id="gw-name" label="Recipient’s full name" value={form.fullName} onChange={set('fullName')} autoComplete="name" error={errors.fullName} />
                  <TextField id="gw-phone" label="Phone number" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" error={errors.phone} placeholder="0901 234 567" inputMode="tel" />
                  <TextField id="gw-address" label="Address" value={form.address} onChange={set('address')} autoComplete="street-address" error={errors.address} placeholder="House number, street, ward" />
                  <TextField id="gw-city" label="Province / City" value={form.city} onChange={set('city')} autoComplete="address-level1" error={errors.city} placeholder="Ho Chi Minh City" />
                  <fieldset className="mt-2">
                    <legend className="field-label">Payment method</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {[
                        { id: 'domestic', label: 'Domestic card', icon: Landmark },
                        { id: 'wallet', label: 'E-wallet', icon: Wallet },
                        { id: 'intl', label: 'International card', icon: CreditCard },
                      ].map((m) => (
                        <label key={m.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border px-3 py-2 text-body-sm ${method === m.id ? 'border-[#14213d] bg-[#14213d]/5' : 'border-black/15'}`}>
                          <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />
                          <m.icon size={16} aria-hidden /> {m.label}
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-body-sm opacity-70">The simulation doesn’t ask for a card number. Choose an outcome below to continue.</p>
                  </fieldset>
                  <div className="mt-2 flex flex-col gap-2">
                    <button type="submit" className="btn rounded-sm bg-[#14213d] text-white hover:opacity-80" disabled={busy}>
                      {busy ? 'Processing…' : `Pay ${formatVND(order.total)} (success)`}
                    </button>
                    <button type="button" className="btn rounded-sm border border-[#14213d]" disabled={busy} onClick={(e) => pay(e, 'failed')}>
                      Simulate failed payment
                    </button>
                    <button type="button" className="btn rounded-sm text-[#14213d] underline" disabled={busy} onClick={() => back('cancelled')}>
                      Cancel payment & return to FitForMe
                    </button>
                  </div>
                  <details className="mt-2 rounded-sm border border-dashed border-black/20 p-3 text-body-sm">
                    <summary className="cursor-pointer font-medium">Other demo scenarios</summary>
                    <div className="mt-3 flex flex-col items-start gap-2">
                      <button type="button" className="underline" onClick={() => { simulateTimeout(order.id); }}>
                        Simulate 30-minute timeout (order auto-cancelled)
                      </button>
                      <button type="button" className="underline" onClick={() => back('success', true)}>
                        Send a result with a forged signature (rejected by FitForMe)
                      </button>
                    </div>
                  </details>
                </form>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
