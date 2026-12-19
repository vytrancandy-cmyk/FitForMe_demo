/**
 * INTEGRATION — Payment Gateway (C-03, C-05, NFR-17). Customers enter delivery and card
 * details only on the gateway; FitForMe redirects to it and receives a signed result.
 */
import { demoHash } from '../../shared/hash';

export type GatewayOutcome = 'success' | 'failed' | 'cancelled';

export interface RefundRequest {
  at: string;
  amount: number;
  reason: string;
}

export interface PaymentGateway {
  /** Open a payment session and return the address to redirect the customer to (FR-56). */
  openSession(orderId: string, total: number): string;
  /** True only when the result carries the gateway's valid signature (NFR-17). */
  verifyResult(orderId: string, outcome: string, signature: string): boolean;
  /** Ask the gateway to refund a payment (FR-60, FR-72). */
  requestRefund(orderId: string, amount: number, reason: string): RefundRequest;
}

const GATEWAY_SECRET = 'demo-gateway-shared-secret';

/** Used by the simulated gateway (src/simulators) to sign its results with the shared secret. */
export function signSimulatedResult(orderId: string, outcome: GatewayOutcome): string {
  return demoHash(`${orderId}|${outcome}`, GATEWAY_SECRET);
}

/** Demo adapter for the simulated gateway page at /payment-gateway/:orderId. */
export const paymentGateway: PaymentGateway = {
  openSession: (orderId) => `/payment-gateway/${orderId}`,
  verifyResult(orderId, outcome, signature) {
    return ['success', 'failed', 'cancelled'].includes(outcome) && signature === signSimulatedResult(orderId, outcome as GatewayOutcome);
  },
  requestRefund: (_orderId, amount, reason) => ({ at: new Date().toISOString(), amount, reason }),
};
