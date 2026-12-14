/**
 * API ENDPOINTS — the server's entry point. Every request from the browser arrives here.
 * Endpoints check who is calling (identity and access, NFR-08) and then hand the request to
 * the responsible service. They hold no business rules.
 *
 * In the demo the browser calls these functions directly instead of over HTTPS, so the whole
 * system runs as a static site. Only the browser's API client (src/presentation/api) and the
 * payment gateway simulator (src/simulators) import this file.
 */
import type { CartItem, Design, Garment, Order, Patch, ShippingDetails, User } from '../../shared/types';
import { readSession, startSession, endSession, touchSession, SESSION_STORAGE_KEY } from './session';
import { resetDemoData, subscribe } from '../data/store';
import * as accountService from '../business/services/AccountService';
import * as catalogueService from '../business/services/CatalogueService';
import * as cartService from '../business/services/CartService';
import * as orderService from '../business/services/OrderService';

export class AccessDeniedError extends Error {
  constructor(message = 'Access denied') {
    super(message);
    this.name = 'AccessDeniedError';
  }
}

const NO_ORDERS: Order[] = [];

function currentUser(): User | undefined {
  const s = readSession();
  return s ? accountService.findUser(s.userId) : undefined;
}

/** The caller must be signed in as `userId`. */
function requireSelf(userId: string): User {
  const user = currentUser();
  if (!user || user.id !== userId) throw new AccessDeniedError();
  return user;
}

/** NFR-08: Admin functions are available only to Admin accounts. */
function requireAdmin(): User {
  const user = currentUser();
  if (!user || user.role !== 'admin') throw new AccessDeniedError();
  return user;
}

const isSelfOrAdmin = (userId: string) => {
  const user = currentUser();
  return !!user && (user.id === userId || user.role === 'admin');
};

export const api = {
  /** Observer: notifies the browser's client Model after every committed change. */
  subscribe,

  session: {
    currentUserId: (): string | null => readSession()?.userId ?? null,
    touch: touchSession,
    signOut: endSession,
    storageKey: SESSION_STORAGE_KEY,
  },

  accounts: {
    async login(email: string, password: string) {
      const result = await accountService.login(email, password);
      if (result.ok) startSession(result.user.id);
      return result;
    },
    async register(input: accountService.RegisterInput) {
      const result = await accountService.register(input);
      if (result.ok) startSession(result.user.id);
      return result;
    },
    getUser: (id: string): User | undefined => accountService.findUser(id),
    verifyToken: (token: string) => accountService.verifyToken(token),
    resendCooldownLeft: (userId: string) => accountService.resendCooldownLeft(userId),
    resendVerification(userId: string) {
      requireSelf(userId);
      return accountService.resendVerification(userId);
    },
    /** Demo only: the in-app inbox standing in for the customer's mailbox. */
    demoInbox: () => accountService.listVerificationEmails(),
    /** Demo only: make a link expire now (AF5). */
    expireEmail: (id: string) => accountService.expireEmail(id),
  },

  catalogue: {
    fetchActiveGarments: () => catalogueService.fetchActiveGarments(),
    listGarments: (): Garment[] => catalogueService.listGarments(),
    getGarment: (id: string): Garment | undefined => catalogueService.getGarment(id),
    listPatches: (): Patch[] => catalogueService.listPatches(),
  },

  cart: {
    /** The caller's saved cart, or undefined if they have none or are not signed in as `userId`. */
    find: (userId: string): CartItem[] | undefined => (currentUser()?.id === userId ? cartService.findCart(userId) : undefined),
    add(userId: string, garment: Garment, design: Design) {
      requireSelf(userId);
      return cartService.addDesignToCart(userId, garment, design);
    },
    availableFor: (item: CartItem) => cartService.availableFor(item),
    validateQuantity: (item: CartItem, qty: number) => cartService.validateQuantity(item, qty),
    setQuantity(userId: string, itemId: string, qty: number) {
      requireSelf(userId);
      cartService.setQuantity(userId, itemId, qty);
    },
    removeItem(userId: string, itemId: string) {
      requireSelf(userId);
      cartService.removeItem(userId, itemId);
    },
  },

  orders: {
    checkStock: (items: CartItem[]) => orderService.checkStock(items),
    create(userId: string) {
      requireSelf(userId);
      return orderService.createOrder(userId);
    },
    /** An order, visible to its customer and to Admins. */
    get(id: string): Order | undefined {
      const order = orderService.getOrder(id);
      return order && isSelfOrAdmin(order.userId) ? order : undefined;
    },
    /** Callback from the Payment Gateway. Trusted only after its signature is verified. */
    handlePaymentResult: (orderId: string, outcome: string, signature: string) => orderService.handleGatewayResult(orderId, outcome, signature),
  },

  /** Calls made by the Payment Gateway itself (here, the simulator). */
  gateway: {
    getOrder: (id: string): Order | undefined => orderService.getOrder(id),
    reportDeliveryDetails: (orderId: string, shipping: ShippingDetails) => orderService.saveShipping(orderId, shipping),
    /** Demo only: pretend 30 minutes have passed without a payment result. */
    simulateTimeout: (orderId: string) => orderService.simulateTimeout(orderId),
  },

  admin: {
    listOrders: (): Order[] => (currentUser()?.role === 'admin' ? orderService.listOrders() : NO_ORDERS),
    advanceStatus(orderId: string) {
      const admin = requireAdmin();
      return orderService.advanceStatus(orderId, admin.fullName);
    },
    cancelOrder(orderId: string) {
      const admin = requireAdmin();
      return orderService.cancelOrder(orderId, admin.fullName);
    },
    saveGarment(garment: Garment) {
      requireAdmin();
      return catalogueService.saveGarment(garment);
    },
    setGarmentActive(id: string, active: boolean) {
      requireAdmin();
      catalogueService.setGarmentActive(id, active);
    },
    savePatch(patch: Patch) {
      requireAdmin();
      catalogueService.savePatch(patch);
    },
    removePatch(id: string) {
      requireAdmin();
      catalogueService.removePatch(id);
    },
  },

  demo: {
    /** Demo only: restore the seed data. */
    reset: resetDemoData,
  },
};

export type Api = typeof api;
