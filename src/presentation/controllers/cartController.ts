/** PRESENTATION — controller for adding to the cart (UC-04, UC-05) and UC-06 Manage Cart. */
import type { CartItem, Design, Garment } from '../../shared/types';
import { apiClient } from '../api/apiClient';

export const addDesignToCart = (userId: string, garment: Garment, design: Design) => apiClient.cart.add(userId, garment, design);
export const availableFor = (item: CartItem) => apiClient.cart.availableFor(item);
export const validateQuantity = (item: CartItem, qty: number) => apiClient.cart.validateQuantity(item, qty);
export const setQuantity = (userId: string, itemId: string, qty: number) => apiClient.cart.setQuantity(userId, itemId, qty);
export const removeItem = (userId: string, itemId: string) => apiClient.cart.removeItem(userId, itemId);
