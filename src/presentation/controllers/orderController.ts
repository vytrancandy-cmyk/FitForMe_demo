/** PRESENTATION — controller for UC-07 Place Order and UC-09 Manage Orders. */
import type { CartItem } from '../../shared/types';
import { apiClient } from '../api/apiClient';

export type CreateOrderResult = ReturnType<typeof apiClient.orders.create>;
export type GatewayHandling = ReturnType<typeof apiClient.orders.handlePaymentResult>;

/** Ids of cart items that cannot be supplied right now. */
export const checkStock = (items: CartItem[]) => apiClient.orders.checkStock(items);
export const createOrder = (userId: string): CreateOrderResult => apiClient.orders.create(userId);
export const handleGatewayResult = (orderId: string, outcome: string, signature: string): GatewayHandling =>
  apiClient.orders.handlePaymentResult(orderId, outcome, signature);

// Admin (UC-09)
export const advanceStatus = (orderId: string) => apiClient.admin.advanceStatus(orderId);
export const cancelOrder = (orderId: string) => apiClient.admin.cancelOrder(orderId);
