/**
 * PRESENTATION — client Model: live data from the server.
 *
 * Observer pattern: each hook subscribes to the API, and React re-renders every View that uses
 * it after a change is committed, so the catalogue, cart badge, stock and order screens stay
 * in step (FR-25). Getters return the server's own objects, so unchanged data keeps the same
 * reference and does not re-render.
 */
import { useSyncExternalStore } from 'react';
import type { CartItem, Garment, Order, Patch, User, VerificationEmail } from '../../shared/types';
import { apiClient } from '../api/apiClient';

function useServerData<T>(get: () => T): T {
  return useSyncExternalStore(apiClient.subscribe, get);
}

export const useGarments = (): Garment[] => useServerData(apiClient.catalogue.listGarments);

export const useGarment = (id: string | undefined): Garment | undefined =>
  useServerData(() => (id ? apiClient.catalogue.getGarment(id) : undefined));

export const usePatches = (): Patch[] => useServerData(apiClient.catalogue.listPatches);

/** The signed-in customer's cart, or undefined when there is none. */
export const useCartItems = (userId: string | undefined): CartItem[] | undefined =>
  useServerData(() => (userId ? apiClient.cart.find(userId) : undefined));

export const useOrder = (id: string | undefined): Order | undefined => useServerData(() => (id ? apiClient.orders.get(id) : undefined));

export const useAdminOrders = (): Order[] => useServerData(apiClient.admin.listOrders);

export const useUser = (id: string | null): User | undefined => useServerData(() => (id ? apiClient.accounts.getUser(id) : undefined));

/** Demo only: verification e-mails shown in the in-app inbox. */
export const useDemoInbox = (): VerificationEmail[] => useServerData(apiClient.accounts.demoInbox);
