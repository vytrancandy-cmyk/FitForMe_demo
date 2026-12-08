export type Category = 'tshirt' | 'hoodie' | 'trousers' | 'jumpsuit';
export type Size = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';
export type Side = 'front' | 'back';

export interface GarmentColour {
  id: string;
  name: string; // Vietnamese display name
  hex: string;
}

/** Printable area per side, in silhouette units (viewBox 0 0 100 120) plus the real-world width in cm. */
export interface PrintArea {
  x: number;
  y: number;
  w: number;
  h: number;
  widthCm: number;
  heightCm: number;
}

export interface Garment {
  id: string;
  name: string;
  category: Category;
  description: string;
  material: string;
  price: number; // VND
  colours: GarmentColour[];
  sizes: Size[];
  /** stock[colourId][size] — synchronised copy of the Inventory System. */
  stock: Record<string, Partial<Record<Size, number>>>;
  printAreas: Record<Side, PrintArea>;
  /** Uploaded images (data URLs). When empty, rendered silhouettes are used. */
  images: string[];
  modelFile?: string;
  active: boolean;
  createdAt: string; // ISO
}

export interface Patch {
  id: string;
  name: string;
  image: string; // data URL
  widthCm: number;
  heightCm: number;
  price: number; // VND
}

export type ElementType = 'text' | 'image' | 'patch';

export interface DesignElement {
  id: string;
  type: ElementType;
  side: Side;
  /** Centre position in cm, relative to top-left of the printable area. */
  x: number;
  y: number;
  /** Printed size in cm. */
  w: number;
  h: number;
  rotation: number; // degrees
  // text
  text?: string;
  font?: string;
  color?: string;
  sizePt?: number;
  // image / patch
  src?: string;
  name?: string;
  patchId?: string;
  patchPrice?: number;
}

export interface Design {
  garmentId: string;
  colourId: string;
  size: Size;
  elements: DesignElement[];
}

export type Role = 'customer' | 'admin';

export interface User {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  verified: boolean;
  createdAt: string;
}

export interface VerificationEmail {
  id: string;
  userId: string;
  to: string;
  token: string;
  sentAt: string;
  expiresAt: string;
  used: boolean;
}

export interface CartItem {
  id: string;
  garmentId: string;
  garmentName: string;
  category: Category;
  colourId: string;
  colourName: string;
  colourHex: string;
  size: Size;
  quantity: number;
  unitPrice: number;
  elements: DesignElement[];
  addedAt: string;
}

export type OrderStatus = 'Pending payment' | 'Confirmed' | 'In production' | 'Shipped' | 'Delivered' | 'Cancelled';
export type PaymentStatus = 'Awaiting payment' | 'Paid' | 'Failed' | 'Expired' | 'Refund requested';

export interface TimelineEntry {
  status: OrderStatus;
  at: string; // ISO
  source: string; // Admin account / Payment Gateway / Automatic expiry / Customer
  note?: string;
}

export interface ShippingDetails {
  fullName: string;
  phone: string;
  address: string;
  city: string;
}

export interface Order {
  id: string;
  userId: string;
  customerName: string;
  email: string;
  items: CartItem[];
  total: number;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  shipping?: ShippingDetails;
  timeline: TimelineEntry[];
  refundRequests: { at: string; amount: number; reason: string }[];
}
