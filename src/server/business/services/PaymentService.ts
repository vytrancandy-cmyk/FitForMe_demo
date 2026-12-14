/**
 * BUSINESS — Payment Service: payment sessions, result verification and refunds (UC-07, UC-09).
 * It never calls Order Service or Cart Service; Order Service coordinates it.
 */
import { paymentGateway, type RefundRequest } from '../../integration/PaymentGateway';

/** FR-56: returns the gateway address to redirect the customer to. */
export function openPaymentSession(orderId: string, total: number): string {
  return paymentGateway.openSession(orderId, total);
}

/** NFR-17: a result is trusted only if the gateway's signature is valid. */
export function verifyPaymentResult(orderId: string, outcome: string, signature: string): boolean {
  return paymentGateway.verifyResult(orderId, outcome, signature);
}

/** FR-60, FR-72 */
export function requestRefund(orderId: string, amount: number, reason: string): RefundRequest {
  return paymentGateway.requestRefund(orderId, amount, reason);
}
