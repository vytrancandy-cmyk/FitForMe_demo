import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Ban, Search, SearchX, X } from 'lucide-react';
import { AdminLayout, StatusPill } from '../../components/admin/AdminLayout';
import { EmptyState, Notice } from '../../components/common/States';
import { DesignThumb, designSummary } from '../../components/products/DesignThumb';
import { useDb } from '../../../models/db';
import { STATUS_FLOW, STATUS_LABEL, advanceStatus, cancelOrder, nextStatus } from '../../../controllers/orderController';
import { useAuth } from '../../../controllers/context/AuthContext';
import { useUI } from '../../../controllers/context/UIContext';
import type { Order, OrderStatus } from '../../../models/types';
import { formatDate, formatTime, formatVND, vnDateKey } from '../../../utils/format';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { t, tn } from '../../../i18n';

const ALL_STATUSES: OrderStatus[] = ['Pending payment', 'Confirmed', 'In production', 'Shipped', 'Delivered', 'Cancelled'];

function statusTone(s: OrderStatus) {
  return s === 'Cancelled' ? 'error' : s === 'Delivered' ? 'inactive' : s === 'Pending payment' ? 'warn' : s === 'Confirmed' ? 'active' : 'neutral';
}

export default function AdminOrdersPage() {
  useDocumentTitle(t('Manage orders'));
  const { orderId } = useParams();
  const orders = useDb((s) => s.orders);
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | OrderStatus>('');
  const [date, setDate] = useState('');

  const list = useMemo(() => {
    const nq = q.trim().toLowerCase().replace(/^#/, '');
    return [...orders]
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)) // FR-68 newest first
      .filter((o) => (!nq || o.id.toLowerCase().includes(nq) || o.customerName.toLowerCase().includes(nq)) && (!status || o.status === status) && (!date || vnDateKey(o.createdAt) === date));
  }, [orders, q, status, date]);

  const selected = orders.find((o) => o.id === orderId);
  const filtersActive = !!(q || status || date);

  return (
    <AdminLayout>
      <div className="mb-6 border-b border-outline-variant pb-6">
        <p className="label-caps text-secondary">{t('Order fulfilment')}</p>
        <h1 className="mt-1 text-headline-m md:text-headline-lg">{t('Manage orders')}</h1>
      </div>
      <div className="grid grid-cols-1 gap-8 2xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
        <section aria-label={t('Order list')} className="min-w-0">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <label htmlFor="order-search" className="sr-only">{t('Search by order number or customer name')}</label>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" aria-hidden />
              <input id="order-search" type="search" className="field pl-9" placeholder={t('Search order number or customer')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div>
              <label htmlFor="order-status" className="sr-only">{t('Filter by status')}</label>
              <select id="order-status" className="field" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | '')}>
                <option value="">{t('All statuses')}</option>
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>{t(STATUS_LABEL[s])}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="order-date" className="sr-only">{t('Filter by order date')}</label>
              <input id="order-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-body-sm text-secondary" aria-live="polite">{tn(list.length, '{n} order · newest first', '{n} orders · newest first')}</p>
            {filtersActive && (
              <button type="button" className="btn-text min-h-8" onClick={() => { setQ(''); setStatus(''); setDate(''); }}>
                <X size={12} aria-hidden /> {t('Clear filters')}
              </button>
            )}
          </div>
          {list.length === 0 ? (
            <EmptyState icon={<SearchX size={28} />} title={t('No orders found')}>{t('No orders match your search or filters.')}</EmptyState>
          ) : (
            <>
              <div className="hidden overflow-x-auto border border-outline-variant bg-surface-container-lowest xl:block">
                <table className="w-full text-body-sm">
                  <caption className="sr-only">{t('Order list, newest first')}</caption>
                  <thead className="border-b border-outline-variant">
                    <tr className="text-left">
                      {['Order number', 'Customer', 'Order date', 'Total', 'Status', ''].map((h, i) => (
                        <th key={i} scope="col" className="label-micro px-4 py-3 text-secondary">{h ? t(h) : <span className="sr-only">{t('Actions')}</span>}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {list.map((o) => (
                      <tr key={o.id} className={o.id === orderId ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'}>
                        <td className="whitespace-nowrap px-4 py-3 font-medium">#{o.id}</td>
                        <td className="px-4 py-3">{o.customerName}</td>
                        <td className="px-4 py-3">{formatDate(o.createdAt)}</td>
                        <td className="whitespace-nowrap px-4 py-3">{formatVND(o.total)}</td>
                        <td className="px-4 py-3"><StatusPill tone={statusTone(o.status)}>{t(STATUS_LABEL[o.status])}</StatusPill></td>
                        <td className="px-4 py-3 text-right">
                          <Link to={`/admin/orders/${o.id}`} className="btn-text min-h-9 text-on-surface" aria-current={o.id === orderId ? 'true' : undefined}>
                            {o.id === orderId ? t('Viewing') : t('View')} <ArrowRight size={12} aria-hidden />
                            <span className="sr-only">{t('order {id}', { id: o.id })}</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col gap-2 xl:hidden">
                {list.map((o) => (
                  <li key={o.id}>
                    <Link to={`/admin/orders/${o.id}`} className={`flex flex-col gap-1 border p-4 text-body-sm ${o.id === orderId ? 'border-primary' : 'border-outline-variant'} bg-surface-container-lowest`}>
                      <span className="flex justify-between gap-2">
                        <span className="font-medium">#{o.id}</span>
                        <StatusPill tone={statusTone(o.status)}>{t(STATUS_LABEL[o.status])}</StatusPill>
                      </span>
                      <span className="text-secondary">
                        {o.customerName} · {formatDate(o.createdAt)} · {formatVND(o.total)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-label={t('Order details')} className="min-w-0">
          {orderId && !selected ? (
            <EmptyState title={t('Order not found')} action={<button type="button" className="btn-secondary" onClick={() => navigate('/admin/orders')}>{t('Close')}</button>}>
              {t('Order {id} doesn’t exist.', { id: orderId })}
            </EmptyState>
          ) : selected ? (
            <OrderDetail order={selected} onClose={() => navigate('/admin/orders')} />
          ) : (
            <div className="hidden border border-dashed border-outline-variant p-10 text-center text-body-sm text-secondary 2xl:block">{t('Select an order to see its details and status timeline.')}</div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}

function OrderDetail({ order, onClose }: { order: Order; onClose: () => void }) {
  const { user } = useAuth();
  const { confirm, toast } = useUI();
  const next = nextStatus(order.status);
  const canCancel = order.status === 'Confirmed';
  const adminName = user?.fullName ?? 'Admin';

  const onAdvance = async () => {
    if (!next) return;
    const ok = await confirm({
      title: t('Update status?'),
      message: t('Move order #{id} from “{from}” to “{to}”. The change will be logged against your account and cannot be undone.', { id: order.id, from: t(STATUS_LABEL[order.status]), to: t(STATUS_LABEL[next]) }),
      confirmLabel: t('Move to {status}', { status: t(STATUS_LABEL[next]) }),
    });
    if (!ok) return;
    const r = advanceStatus(order.id, adminName);
    toast(r.ok ? t('Status updated') : r.message, r.ok ? 'success' : 'error');
  };

  const onCancel = async () => {
    const ok = await confirm({
      title: t('Cancel order?'),
      message: t('Order #{id} will be cancelled. Items will be returned to the inventory system and a refund request for {amount} will be sent to the payment gateway. This cannot be undone.', { id: order.id, amount: formatVND(order.total) }),
      confirmLabel: t('Cancel order'),
      cancelLabel: t('Keep order'),
      danger: true,
    });
    if (!ok) return;
    const r = cancelOrder(order.id, adminName);
    toast(r.message, r.ok ? 'success' : 'error');
  };

  const reached = new Set(order.timeline.map((e) => e.status));
  const futureSteps = order.status === 'Cancelled' ? [] : STATUS_FLOW.filter((s) => !reached.has(s));

  return (
    <article className="animate-fade-in flex flex-col gap-6 border border-outline-variant bg-surface-container-lowest p-5 sm:p-6 2xl:sticky 2xl:top-24">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="label-caps text-secondary">{t('Order details · Payment: {status}', { status: t(order.paymentStatus) })}</p>
          <h2 className="mt-1 text-headline-md">
            #{order.id} — {order.customerName}
          </h2>
          <p className="text-body-sm text-secondary">
            {order.email} · {t('Placed {date} {time} (UTC+7)', { date: formatDate(order.createdAt), time: formatTime(order.createdAt) })}
          </p>
        </div>
        <button type="button" className="icon-btn -mr-2 -mt-2" aria-label={t('Close order details')} onClick={onClose}>
          <X size={18} />
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={statusTone(order.status)}>{t(STATUS_LABEL[order.status])}</StatusPill>
        {next && (
          <button type="button" className="btn-primary min-h-10 py-2" onClick={onAdvance}>
            {t('Update status → {status}', { status: t(STATUS_LABEL[next]) })}
          </button>
        )}
        {canCancel && (
          <button type="button" className="btn-secondary min-h-10 border-error py-2 text-error" onClick={onCancel}>
            <Ban size={14} aria-hidden /> {t('Cancel order')}
          </button>
        )}
      </div>
      {!next && !canCancel && (
        <Notice>
          {order.status === 'Pending payment'
            ? t('Awaiting confirmation from the payment gateway — admins can’t update it yet.')
            : order.status === 'Delivered'
              ? t('Delivered — final status, can’t be changed.')
              : t('Cancelled — final status, can’t be changed.')}
        </Notice>
      )}
      {order.status === 'In production' || order.status === 'Shipped' ? <p className="-mt-3 text-body-sm text-secondary">{t('Orders can only be cancelled while Confirmed (before printing).')}</p> : null}

      <section>
        <h3 className="label-caps mb-3">{t('Items')}</h3>
        <ul className="divide-y divide-outline-variant border-y border-outline-variant">
          {order.items.map((i) => (
            <li key={i.id} className="flex gap-3 py-3 text-body-sm">
              <div className="h-16 w-16 shrink-0 border border-outline-variant bg-surface-container-low">
                <DesignThumb item={i} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t(i.garmentName)}</p>
                <p className="text-secondary">
                  {t('Size {s}', { s: i.size })} · {t(i.colourName)} · {t('Qty {n}', { n: i.quantity })} · {formatVND(i.unitPrice * i.quantity)}
                </p>
                <p className="text-secondary">{designSummary(i)}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between text-body-sm">
          <span className="text-secondary">{t('Total')}</span> <strong>{formatVND(order.total)}</strong>
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
        <div>
          <h3 className="label-caps mb-2">{t('Delivery address')}</h3>
          {order.shipping ? (
            <p className="text-on-surface-variant">
              {order.shipping.fullName} · {order.shipping.phone}
              <br />
              {order.shipping.address}, {order.shipping.city}
            </p>
          ) : (
            <p className="text-secondary">{t('Not yet available (customer hasn’t completed the payment gateway).')}</p>
          )}
        </div>
        <div>
          <h3 className="label-caps mb-2">{t('Refunds')}</h3>
          {order.refundRequests.length ? (
            <ul className="text-on-surface-variant">
              {order.refundRequests.map((r, i) => (
                <li key={i}>
                  {formatVND(r.amount)} · {formatDate(r.at)} {formatTime(r.at)} · {t(r.reason)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-secondary">{t('No refund requests.')}</p>
          )}
        </div>
      </section>

      <section>
        <h3 className="label-caps mb-3">{t('Status timeline')}</h3>
        <ol className="relative flex flex-col gap-4 border-l border-outline-variant pl-5">
          {order.timeline.map((e, i) => {
            const current = i === order.timeline.length - 1;
            return (
              <li key={i} className="relative">
                <span className={`absolute -left-[25px] top-1 h-2.5 w-2.5 ${current ? 'bg-primary' : 'border border-primary bg-surface-container-lowest'}`} aria-hidden />
                <p className={`text-body-sm ${current ? 'font-semibold' : ''}`}>
                  {t(STATUS_LABEL[e.status])} {current && <span className="label-micro text-secondary">{t('(current)')}</span>}
                </p>
                <p className="text-body-sm text-secondary">
                  {formatDate(e.at)} · {formatTime(e.at)} · {e.source.startsWith('Admin · ') ? `${t('Admin')} · ${e.source.slice(8)}` : t(e.source)}
                </p>
                {e.note && <p className="text-body-sm text-secondary">{t(e.note)}</p>}
              </li>
            );
          })}
          {futureSteps.map((s) => (
            <li key={s} className="relative opacity-60">
              <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 border border-outline bg-surface-container-lowest" aria-hidden />
              <p className="text-body-sm">{t(STATUS_LABEL[s])}</p>
              <p className="text-body-sm text-secondary">{t('Not yet reached')}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-body-sm text-secondary">{t('Status history cannot be edited or deleted.')}</p>
      </section>
    </article>
  );
}
