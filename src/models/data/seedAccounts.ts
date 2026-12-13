import type { CartItem, DesignElement, Garment, Order, OrderStatus, TimelineEntry, User } from '../types';
import { demoHash } from '../../utils/hash';

/**
 * Demo accounts (frontend simulation only — passwords are stored as a demo hash, never plain text).
 *   Customer (verified):   khachhang@fitforme.vn / Demo1234
 *   Customer (unverified): chuaxacminh@fitforme.vn / Demo1234
 *   Admin:                 admin@fitforme.vn / Admin2026
 */
export const DEMO_ACCOUNTS = [
  { label: 'Verified customer', email: 'khachhang@fitforme.vn', password: 'Demo1234' },
  { label: 'Unverified customer', email: 'chuaxacminh@fitforme.vn', password: 'Demo1234' },
  { label: 'Administrator', email: 'admin@fitforme.vn', password: 'Admin2026' },
];

export function buildSeedUsers(): User[] {
  const created = '2026-11-01T02:00:00.000Z';
  const mk = (id: string, fullName: string, email: string, pw: string, role: User['role'], verified: boolean): User => ({
    id,
    fullName,
    email,
    passwordHash: demoHash(pw),
    role,
    verified,
    createdAt: created,
  });
  return [
    mk('u_admin', 'Nguyễn Thị Lâm', 'admin@fitforme.vn', 'Admin2026', 'admin', true),
    mk('u_c1', 'Trần Minh Anh', 'khachhang@fitforme.vn', 'Demo1234', 'customer', true),
    mk('u_c2', 'Lê Hoàng Nam', 'chuaxacminh@fitforme.vn', 'Demo1234', 'customer', false),
    mk('u_c3', 'Phạm Quỳnh Như', 'quynhnhu@example.com', 'Demo1234', 'customer', true),
    mk('u_c4', 'Võ Đức Huy', 'duchuy@example.com', 'Demo1234', 'customer', true),
    mk('u_c5', 'Đặng Bảo Ngọc', 'baongoc@example.com', 'Demo1234', 'customer', true),
  ];
}

const textEl = (text: string, side: 'front' | 'back' = 'front'): DesignElement => ({
  id: 'e_' + text.replace(/\W/g, '').toLowerCase(),
  type: 'text',
  side,
  x: 14,
  y: 10,
  w: Math.min(24, text.length * 2.4),
  h: 3.4,
  rotation: 0,
  text,
  font: 'Inter',
  color: '#000000',
  sizePt: 28,
});

function item(g: Garment, colourIdx: number, size: CartItem['size'], qty: number, els: DesignElement[]): CartItem {
  const c = g.colours[colourIdx] ?? g.colours[0];
  return {
    id: `ci_${g.id}_${size}_${colourIdx}`,
    garmentId: g.id,
    garmentName: g.name,
    category: g.category,
    colourId: c.id,
    colourName: c.name,
    colourHex: c.hex,
    size,
    quantity: qty,
    unitPrice: g.price,
    elements: els.map((e) => ({ ...e, x: Math.min(e.x, g.printAreas[e.side].widthCm / 2), y: Math.min(e.y, g.printAreas[e.side].heightCm / 2) })),
    addedAt: '2026-12-01T02:00:00.000Z',
  };
}

const FLOW: OrderStatus[] = ['Pending payment', 'Confirmed', 'In production', 'Shipped', 'Delivered'];

function timelineFor(status: OrderStatus, created: Date): TimelineEntry[] {
  const t: TimelineEntry[] = [{ status: 'Pending payment', at: created.toISOString(), source: 'Customer (order placed)' }];
  if (status === 'Pending payment') return t;
  if (status === 'Cancelled') {
    t.push({ status: 'Confirmed', at: new Date(+created + 4 * 60e3).toISOString(), source: 'Payment gateway' });
    t.push({ status: 'Cancelled', at: new Date(+created + 5 * 3600e3).toISOString(), source: 'Admin · Nguyễn Thị Lâm', note: 'Stock returned and refund requested' });
    return t;
  }
  const idx = FLOW.indexOf(status);
  for (let i = 1; i <= idx; i++) {
    t.push({
      status: FLOW[i],
      at: new Date(+created + (i === 1 ? 4 * 60e3 : i * 26 * 3600e3)).toISOString(),
      source: i === 1 ? 'Payment gateway' : 'Admin · Nguyễn Thị Lâm',
    });
  }
  return t;
}

export function buildSeedOrders(garments: Garment[]): Order[] {
  const g = (id: string) => garments.find((x) => x.id === id)!;
  const specs: { id: string; user: [string, string, string]; status: OrderStatus; daysAgo: number; items: CartItem[]; city: string }[] = [
    { id: 'FFM-2026-4812', user: ['u_c1', 'Trần Minh Anh', 'khachhang@fitforme.vn'], status: 'Confirmed', daysAgo: 1, city: 'Ho Chi Minh City', items: [item(g('g001'), 0, 'M', 1, [textEl('STUDIO 26')]), item(g('g009'), 0, 'L', 1, [textEl('SAIGON', 'back')])] },
    { id: 'FFM-2026-4811', user: ['u_c3', 'Phạm Quỳnh Như', 'quynhnhu@example.com'], status: 'In production', daysAgo: 2, city: 'Hanoi', items: [item(g('g010'), 1, 'M', 1, [textEl('NHƯ')])] },
    { id: 'FFM-2026-4809', user: ['u_c4', 'Võ Đức Huy', 'duchuy@example.com'], status: 'Shipped', daysAgo: 3, city: 'Da Nang', items: [item(g('g021'), 0, 'L', 1, [textEl('HUY.V')])] },
    { id: 'FFM-2026-4805', user: ['u_c5', 'Đặng Bảo Ngọc', 'baongoc@example.com'], status: 'Delivered', daysAgo: 6, city: 'Can Tho', items: [item(g('g002'), 2, 'S', 2, [textEl('NGỌC')])] },
    { id: 'FFM-2026-4801', user: ['u_c3', 'Phạm Quỳnh Như', 'quynhnhu@example.com'], status: 'Cancelled', daysAgo: 8, city: 'Hanoi', items: [item(g('g016'), 0, 'M', 1, [])] },
    { id: 'FFM-2026-4798', user: ['u_c4', 'Võ Đức Huy', 'duchuy@example.com'], status: 'Delivered', daysAgo: 10, city: 'Da Nang', items: [item(g('g014'), 1, 'XL', 1, [textEl('DH 98')])] },
  ];
  const now = Date.now();
  return specs.map((s) => {
    const created = new Date(now - s.daysAgo * 86400e3 - 3 * 3600e3);
    const total = s.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
    return {
      id: s.id,
      userId: s.user[0],
      customerName: s.user[1],
      email: s.user[2],
      items: s.items,
      total,
      createdAt: created.toISOString(),
      status: s.status,
      paymentStatus: s.status === 'Cancelled' ? 'Refund requested' : 'Paid',
      shipping: { fullName: s.user[1], phone: '0901 234 567', address: '42 Nguyen Hue St, Ben Nghe Ward', city: s.city },
      timeline: timelineFor(s.status, created),
      refundRequests: s.status === 'Cancelled' ? [{ at: new Date(+created + 5 * 3600e3).toISOString(), amount: total, reason: 'Order cancelled by admin' }] : [],
    } satisfies Order;
  });
}
