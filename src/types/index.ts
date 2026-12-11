export type CurrencyCode = "INR" | "USD" | "GBP" | "AED";

export type Model3DType =
  | "necklace"
  | "earring"
  | "choker"
  | "bangle"
  | "tikka"
  | "ring"
  | "payal";

export type PaymentMethod = "COD" | "UPI_CARD" | "STORE_PICKUP";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  shortTagline: string;
  description: string;
  priceINR: number;
  originalPriceINR: number;
  discountPercent: number;
  images: string[];
  material: string;
  plating: string;
  weightGrams: number;
  dimensions: string;
  occasion: string;
  stock: number;
  inStock: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isBridal: boolean;
  rating: number;
  reviewCount: number;
  tags: string[];
  has3DView: boolean;
  model3DType: Model3DType;
  metalFinishes: string[];
}

export interface CatalogCategory {
  id: string;
  title: string;
  subtitle: string;
  slug: string;
  image: string;
  itemCountLabel: string;
  /** True when the category was added via the Admin app (Firestore `categories`). */
  isCustom?: boolean;
  sortOrder?: number;
}

export type TrustBadgeIcon =
  | "store"
  | "credit-card"
  | "truck"
  | "map-pin"
  | "shield-check"
  | "sparkles"
  | "clock"
  | "award";

export interface TrustBadgeItem {
  id: string;
  title: string;
  desc: string;
  icon: TrustBadgeIcon;
}

export interface StorefrontSettings {
  siteTitle: string;
  brandName: string;
  brandSubtitle: string;
  heroImage: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  deliveryTimelineLabel: string;
  freeShippingThresholdINR: number;
  shippingFeeINR: number;
  trustBadges: TrustBadgeItem[];
  announcements: string[];
  footerTagline: string;
  footerDescription: string;
  promiseTitle: string;
  promiseDescription: string;
  apiBaseUrl?: string;
  notifyOnNewOrder: boolean;
  notifyOnUserSignIn: boolean;
  notifyOnOrderCancel: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
  selectedFinish: string;
  product: Product;
}

export interface UserAddress {
  street?: string;
  landmark?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface OrderLocation {
  lat: number;
  lng: number;
  displayName: string;
  osmUrl: string;
}

export interface SavedLocation {
  id: string;
  label: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  location: OrderLocation;
  lastUsedAt: string;
  source?: "order" | "saved" | "gps";
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  photoURL: string;
  provider: "google" | "google-onetap" | "facebook" | "guest";
  isAdmin: boolean;
  welcomeEmailSent: boolean;
  createdAt: string;
  lastLoginAt: string;
  favorites: string[];
  cart: CartItem[];
  address?: UserAddress;
  lastLocation?: OrderLocation;
  savedLocations?: SavedLocation[];
}

export interface DeliveryAddress {
  fullName?: string;
  phone?: string;
  email?: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items: CartItem[];
  subtotalINR: number;
  discountINR?: number;
  promoCode?: string;
  shippingINR: number;
  totalINR: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  deliveryAddress: DeliveryAddress;
  location: OrderLocation | null;
  notes: string;
  createdAt: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface VideoCallRequest {
  id: string;
  name: string;
  phone: string;
  preferredDate: string;
  preferredSlot: string;
  interestCategory: string;
  createdAt: string;
}