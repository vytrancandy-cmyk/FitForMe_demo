const VND = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

/** e.g. 390.000 ₫ (NFR-14). */
export function formatVND(amount: number): string {
  return VND.format(Math.round(amount));
}

const TZ = 'Asia/Ho_Chi_Minh';
const dateParts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
const timeParts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });

/** DD/MM/YYYY in Vietnam time (UTC+7). */
export function formatDate(iso: string | Date): string {
  return dateParts.format(new Date(iso));
}

/** HH:mm in Vietnam time (UTC+7). */
export function formatTime(iso: string | Date): string {
  return timeParts.format(new Date(iso));
}

export function formatDateTime(iso: string | Date): string {
  return `${formatDate(iso)} · ${formatTime(iso)} (UTC+7)`;
}

/** YYYY-MM-DD of a timestamp in Vietnam time, used by date filters. */
export function vnDateKey(iso: string | Date): string {
  const [d, m, y] = formatDate(iso).split('/');
  return `${y}-${m}-${d}`;
}

export function cm(n: number): string {
  return n.toLocaleString('en-GB', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
