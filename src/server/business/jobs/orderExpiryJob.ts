/**
 * BUSINESS — order expiry job (FR-60). Cancels pending orders that have had no payment
 * result for 30 minutes. On a real server it runs on a timer whether or not the customer's
 * browser is open; in the demo it starts with the app.
 */
import { expirePendingOrders } from '../services/OrderService';

const INTERVAL_MS = 30000;

export function startOrderExpiryJob(): () => void {
  expirePendingOrders();
  const timer = window.setInterval(expirePendingOrders, INTERVAL_MS);
  return () => window.clearInterval(timer);
}
