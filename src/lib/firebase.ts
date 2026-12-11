import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut as firebaseSignOut,
  Auth,
  User as FirebaseUser,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  Firestore,
  Unsubscribe,
} from "firebase/firestore";
import { DEFAULT_FALLBACK_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/catalog";
import { DEFAULT_STOREFRONT_SETTINGS } from "@/lib/site";
import {
  CartItem,
  CatalogCategory,
  Order,
  OrderLocation,
  Product,
  SavedLocation,
  StorefrontSettings,
  TrustBadgeIcon,
  TrustBadgeItem,
  UserAddress,
  UserProfile,
  VideoCallRequest,
} from "@/types";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };

export function normalizeOrderLocation(
  raw?: Partial<OrderLocation> | null
): OrderLocation | null {
  if (!raw) return null;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const osmUrl =
    typeof raw.osmUrl === "string" && raw.osmUrl.trim()
      ? raw.osmUrl.trim()
      : `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`;
  const displayName =
    typeof raw.displayName === "string" && raw.displayName.trim()
      ? raw.displayName.trim()
      : `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  return { lat, lng, displayName, osmUrl };
}

export function normalizeSavedLocation(
  raw?: Partial<SavedLocation> | null
): SavedLocation | null {
  if (!raw) return null;
  const loc = normalizeOrderLocation(raw.location);
  if (!loc) return null;
  const street = String(raw.street || "").trim();
  const landmark = String(raw.landmark || "").trim();
  const city = String(raw.city || "").trim();
  const state = String(raw.state || "").trim();
  const pincode = String(raw.pincode || "").trim();
  const id =
    String(raw.id || "").trim() ||
    `loc-${loc.lat.toFixed(4)}-${loc.lng.toFixed(4)}`;
  const label =
    String(raw.label || "").trim() ||
    street.split(",")[0]?.trim() ||
    city ||
    "Saved Address";

  return {
    id,
    label,
    street,
    landmark,
    city,
    state,
    pincode,
    location: loc,
    lastUsedAt: String(raw.lastUsedAt || new Date().toISOString()),
    source: raw.source === "order" || raw.source === "gps" ? raw.source : "saved",
  };
}

function isSameSavedLocation(a: SavedLocation, b: SavedLocation): boolean {
  if (a.id === b.id) return true;
  const closeCoords =
    Math.abs(a.location.lat - b.location.lat) < 0.0008 &&
    Math.abs(a.location.lng - b.location.lng) < 0.0008;
  const sameStreet =
    a.street.trim().toLowerCase() === b.street.trim().toLowerCase() &&
    a.city.trim().toLowerCase() === b.city.trim().toLowerCase();
  return closeCoords && (sameStreet || !a.street || !b.street);
}

export function mergeSavedLocations(
  existing: SavedLocation[] = [],
  incoming: SavedLocation[] = [],
  limit = 12
): SavedLocation[] {
  const combined = [...incoming, ...existing]
    .map((item) => normalizeSavedLocation(item))
    .filter((item): item is SavedLocation => Boolean(item));

  combined.sort((a, b) => (b.lastUsedAt || "").localeCompare(a.lastUsedAt || ""));

  const deduped: SavedLocation[] = [];
  for (const item of combined) {
    const existingIdx = deduped.findIndex((d) => isSameSavedLocation(d, item));
    if (existingIdx === -1) {
      deduped.push(item);
    } else {
      const current = deduped[existingIdx];
      // Prefer richer street/label metadata while keeping newest lastUsedAt
      deduped[existingIdx] = {
        ...current,
        street: current.street || item.street,
        landmark: current.landmark || item.landmark,
        city: current.city || item.city,
        state: current.state || item.state,
        pincode: current.pincode || item.pincode,
        label:
          current.label && current.label !== "Saved Address"
            ? current.label
            : item.label,
      };
    }
    if (deduped.length >= limit) break;
  }

  return deduped;
}

export function extractSavedLocationsFromOrders(orders: Order[]): SavedLocation[] {
  const items: SavedLocation[] = [];
  for (const order of orders) {
    const loc = normalizeOrderLocation(order.location);
    if (!loc) continue;
    const addr = order.deliveryAddress;
    const entry = normalizeSavedLocation({
      id: `ord-${loc.lat.toFixed(4)}-${loc.lng.toFixed(4)}`,
      label:
        addr?.street?.split(",")[0]?.trim() ||
        addr?.city ||
        `Order ${order.orderNumber}`,
      street: addr?.street || "",
      landmark: addr?.landmark || "",
      city: addr?.city || "",
      state: addr?.state || "",
      pincode: addr?.pincode || "",
      location: loc,
      lastUsedAt: order.createdAt || new Date().toISOString(),
      source: "order",
    });
    if (entry) items.push(entry);
  }
  return items;
}

export function normalizeUserProfile(
  uid: string,
  raw?: Partial<UserProfile> | null,
  fallback?: Partial<UserProfile>
): UserProfile {
  const now = new Date().toISOString();
  const displayName =
    (raw?.displayName ?? fallback?.displayName ?? "").trim() || "Sona Patron";
  const email = (raw?.email ?? fallback?.email ?? "").trim();
  const phone = (raw?.phone ?? fallback?.phone ?? "").trim();
  const photoURL = (raw?.photoURL ?? fallback?.photoURL ?? "").trim();
  const provider = raw?.provider || fallback?.provider || "google";

  const rawSaved = Array.isArray(raw?.savedLocations)
    ? raw.savedLocations
    : Array.isArray(fallback?.savedLocations)
      ? fallback.savedLocations
      : [];
  const savedLocations = mergeSavedLocations(rawSaved, []);
  const lastLocation = normalizeOrderLocation(
    raw?.lastLocation ?? fallback?.lastLocation
  );

  return {
    uid,
    email,
    displayName,
    phone,
    photoURL,
    provider,
    isAdmin: Boolean(raw?.isAdmin ?? fallback?.isAdmin ?? false),
    welcomeEmailSent: Boolean(
      raw?.welcomeEmailSent ?? fallback?.welcomeEmailSent ?? false
    ),
    createdAt: raw?.createdAt || fallback?.createdAt || now,
    lastLoginAt: raw?.lastLoginAt || fallback?.lastLoginAt || now,
    favorites: Array.isArray(raw?.favorites)
      ? raw.favorites
      : Array.isArray(fallback?.favorites)
        ? fallback.favorites
        : [],
    cart: Array.isArray(raw?.cart)
      ? raw.cart
      : Array.isArray(fallback?.cart)
        ? fallback.cart
        : [],
    ...(raw?.address || fallback?.address
      ? { address: raw?.address || fallback?.address }
      : {}),
    ...(lastLocation ? { lastLocation } : {}),
    ...(savedLocations.length > 0 ? { savedLocations } : {}),
  };
}

export async function notifyAdminUserLogin(payload: {
  uid: string;
  email: string;
  displayName: string;
  provider: "google" | "google-onetap" | "facebook" | "guest";
}): Promise<void> {
  try {
    await fetch("/api/notifications/user-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify(payload),
    });
  } catch {
    // Never block customer login if notification dispatch fails
  }
}

export async function triggerWelcomeEmail(
  email: string,
  displayName: string,
  provider: "google" | "google-onetap" | "facebook" | "guest"
): Promise<{ sent: boolean; mode: string }> {
  if (!email) return { sent: false, mode: "no-email" };
  try {
    const res = await fetch("/api/auth/welcome-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ email, displayName, provider }),
    });
    if (!res.ok) return { sent: false, mode: "error" };
    return await res.json();
  } catch {
    return { sent: false, mode: "network-error" };
  }
}

async function syncAuthenticatedUser(
  fbUser: FirebaseUser,
  providerName: "google" | "google-onetap" | "facebook"
): Promise<{ profile: UserProfile; isNewOrWelcomeSent: boolean }> {
  const now = new Date().toISOString();

  let profile = normalizeUserProfile(fbUser.uid, {
    email: fbUser.email || "",
    displayName: fbUser.displayName || "Sona Patron",
    phone: fbUser.phoneNumber || "",
    photoURL: fbUser.photoURL || "",
    provider: providerName,
    isAdmin: false,
    welcomeEmailSent: false,
    createdAt: now,
    lastLoginAt: now,
  });
  let shouldSendWelcome = false;

  if (db) {
    try {
      const userRef = doc(db, "users", fbUser.uid);
      const snap = await getDoc(userRef);

      if (!snap.exists()) {
        shouldSendWelcome = true;
        await setDoc(userRef, profile);
      } else {
        const existing = snap.data() as Partial<UserProfile>;
        shouldSendWelcome = !existing.welcomeEmailSent;
        profile = normalizeUserProfile(fbUser.uid, {
          ...existing,
          email: fbUser.email || existing.email || "",
          displayName: fbUser.displayName || existing.displayName || "Sona Patron",
          phone: fbUser.phoneNumber || existing.phone || "",
          photoURL: fbUser.photoURL || existing.photoURL || "",
          provider: providerName,
          lastLoginAt: now,
        });
        await setDoc(
          userRef,
          {
            lastLoginAt: now,
            email: profile.email,
            displayName: profile.displayName,
            phone: profile.phone,
            photoURL: profile.photoURL,
            provider: providerName,
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn("Firestore user profile sync skipped:", err);
    }
  }

  if (shouldSendWelcome && profile.email) {
    const mailResult = await triggerWelcomeEmail(
      profile.email,
      profile.displayName,
      providerName
    );
    if (mailResult.sent && db) {
      profile.welcomeEmailSent = true;
      try {
        await setDoc(
          doc(db, "users", fbUser.uid),
          { welcomeEmailSent: true },
          { merge: true }
        );
      } catch {
        // ignore if Firestore rules block client write
      }
    }
  }

  void notifyAdminUserLogin({
    uid: profile.uid,
    email: profile.email,
    displayName: profile.displayName,
    provider: providerName,
  });

  return { profile, isNewOrWelcomeSent: shouldSendWelcome };
}

export async function signInWithProvider(
  providerName: "google" | "facebook"
): Promise<{ profile: UserProfile; isNewOrWelcomeSent: boolean }> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error("FIREBASE_NOT_CONFIGURED");
  }

  const provider =
    providerName === "google"
      ? new GoogleAuthProvider()
      : new FacebookAuthProvider();

  if (providerName === "facebook") {
    provider.addScope("email");
    provider.addScope("public_profile");
  }

  const cred = await signInWithPopup(auth, provider);
  return syncAuthenticatedUser(cred.user, providerName);
}

export async function signInWithGoogleOneTapCredential(
  idToken: string
): Promise<{ profile: UserProfile; isNewOrWelcomeSent: boolean }> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error("FIREBASE_NOT_CONFIGURED");
  }

  const credential = GoogleAuthProvider.credential(idToken);
  const cred = await signInWithCredential(auth, credential);
  return syncAuthenticatedUser(cred.user, "google-onetap");
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  if (!isFirebaseConfigured || !db) return null;
  try {
    const userRef = doc(db, "users", uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    return normalizeUserProfile(uid, snap.data() as Partial<UserProfile>);
  } catch (err) {
    console.warn("Could not fetch Firestore user profile:", err);
    return null;
  }
}

export async function updateUserProfileDetails(
  uid: string,
  payload: {
    displayName?: string;
    email?: string;
    phone?: string;
    address?: UserAddress;
    lastLocation?: OrderLocation;
    savedLocations?: SavedLocation[];
  }
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  try {
    const clean: Record<string, unknown> = {
      lastLoginAt: new Date().toISOString(),
    };
    if (payload.displayName !== undefined && payload.displayName.trim()) {
      clean.displayName = payload.displayName.trim();
    }
    if (payload.email !== undefined && payload.email.trim()) {
      clean.email = payload.email.trim();
    }
    if (payload.phone !== undefined) {
      clean.phone = payload.phone.trim();
    }
    if (payload.address !== undefined) {
      clean.address = payload.address;
    }
    if (payload.lastLocation !== undefined) {
      const normalized = normalizeOrderLocation(payload.lastLocation);
      if (normalized) clean.lastLocation = normalized;
    }
    if (payload.savedLocations !== undefined) {
      clean.savedLocations = mergeSavedLocations(payload.savedLocations, []);
    }
    await setDoc(doc(db, "users", uid), clean, { merge: true });
  } catch (err) {
    console.warn("Could not update Firestore user profile details:", err);
  }
}

export async function syncUserCartAndFavorites(
  uid: string,
  payload: { cart?: CartItem[]; favorites?: string[] }
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  try {
    const userRef = doc(db, "users", uid);
    await setDoc(userRef, payload, { merge: true });
  } catch {
    // Graceful silent fallback when offline or demo user
  }
}

export async function logoutFirebase(): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  await firebaseSignOut(auth);
}

// ---------------------------------------------------------------------------
// PRODUCTS
// ---------------------------------------------------------------------------

function normalizeProductImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim()) {
      out.push(item.trim());
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const url =
        (obj.imageUrl as string) ||
        (obj.thumbnailUrl as string) ||
        (obj.webViewLink as string) ||
        (obj.url as string) ||
        "";
      if (typeof url === "string" && url.trim()) out.push(url.trim());
    }
  }
  return out;
}

function normalizeProduct(docId: string, raw: Record<string, unknown>): Product {
  const priceINR = Number(raw.priceINR ?? 0) || 0;
  const originalPriceINR = Number(raw.originalPriceINR ?? priceINR) || priceINR;
  const discountPercent =
    typeof raw.discountPercent === "number"
      ? raw.discountPercent
      : originalPriceINR > priceINR
        ? Math.round(((originalPriceINR - priceINR) / originalPriceINR) * 100)
        : 0;

  const images = normalizeProductImages(raw.images);
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const metalFinishes =
    Array.isArray(raw.metalFinishes) && raw.metalFinishes.length > 0
      ? raw.metalFinishes.map((f) => String(f).trim()).filter(Boolean)
      : ["22K Antique Gold"];

  return {
    id: String(raw.id || docId),
    name: String(raw.name || "Untitled Jewellery"),
    slug: String(raw.slug || docId),
    category: String(raw.category || "One Gram Jewellery"),
    categorySlug: String(raw.categorySlug || "one-gram-jewellery"),
    shortTagline: String(raw.shortTagline || ""),
    description: String(raw.description || ""),
    priceINR,
    originalPriceINR,
    discountPercent,
    images: images.length > 0 ? images : ["/images/cat-kundan-necklace.jpg"],
    material: String(raw.material || "Handcrafted Brass & Kundan"),
    plating: String(raw.plating || "22K Antique Gold Micron"),
    weightGrams: Number(raw.weightGrams ?? 45) || 45,
    dimensions: String(raw.dimensions || "Standard Fit"),
    occasion: String(raw.occasion || "Festive, Wedding"),
    stock: Number(raw.stock ?? 0) || 0,
    inStock: raw.inStock !== false,
    isBestSeller: Boolean(raw.isBestSeller),
    isNewArrival: Boolean(raw.isNewArrival),
    isBridal: raw.isBridal !== false,
    rating: Number(raw.rating ?? 4.8) || 4.8,
    reviewCount: Number(raw.reviewCount ?? 1) || 1,
    tags,
    has3DView: Boolean(raw.has3DView),
    model3DType: (raw.model3DType as Product["model3DType"]) || "necklace",
    metalFinishes,
  };
}

export async function fetchProductsFromFirestore(): Promise<Product[]> {
  if (!isFirebaseConfigured || !db) return INITIAL_PRODUCTS;
  try {
    const snap = await getDocs(collection(db, "products"));
    if (snap.empty) {
      return INITIAL_PRODUCTS;
    }
    return snap.docs.map((d) =>
      normalizeProduct(d.id, d.data() as Record<string, unknown>)
    );
  } catch {
    return INITIAL_PRODUCTS;
  }
}

export function subscribeToProducts(
  onData: (products: Product[]) => void,
  onError?: () => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  return onSnapshot(
    collection(db, "products"),
    (snap) => {
      if (snap.empty) {
        onData(INITIAL_PRODUCTS);
        return;
      }
      onData(
        snap.docs.map((d) =>
          normalizeProduct(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    () => {
      onData(INITIAL_PRODUCTS);
      onError?.();
    }
  );
}

// ---------------------------------------------------------------------------
// CATEGORIES — Firestore-first (read-only on storefront; managed in Flutter Admin)
// ---------------------------------------------------------------------------

function normalizeCategoryDoc(
  docId: string,
  m: Record<string, unknown>
): CatalogCategory {
  const slug = String(m.slug || docId).trim();
  const title = String(m.title || m.name || slug).trim();
  const image =
    String(m.image || "").trim() || "/images/cat-kundan-necklace.jpg";
  return {
    id: `cat-${slug}`,
    title,
    subtitle: String(m.subtitle || "Curated Collection").trim(),
    slug,
    image,
    itemCountLabel: String(m.itemCountLabel || "New").trim(),
    isCustom: !Boolean(m.isDefault),
    sortOrder: typeof m.sortOrder === "number" ? m.sortOrder : 999,
  };
}

function sortCategories(list: CatalogCategory[]): CatalogCategory[] {
  return [...list].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    if (orderDiff !== 0) return orderDiff;
    return a.title.localeCompare(b.title);
  });
}

export async function fetchCategoriesFromFirestore(): Promise<CatalogCategory[]> {
  if (!isFirebaseConfigured || !db) return DEFAULT_FALLBACK_CATEGORIES;

  try {
    const snap = await getDocs(collection(db, "categories"));
    if (snap.empty) {
      return DEFAULT_FALLBACK_CATEGORIES;
    }
    return sortCategories(
      snap.docs.map((d) =>
        normalizeCategoryDoc(d.id, d.data() as Record<string, unknown>)
      )
    );
  } catch {
    return DEFAULT_FALLBACK_CATEGORIES;
  }
}

export function subscribeToCategories(
  onData: (categories: CatalogCategory[]) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  return onSnapshot(
    collection(db, "categories"),
    (snap) => {
      if (snap.empty) {
        onData(DEFAULT_FALLBACK_CATEGORIES);
        return;
      }
      onData(
        sortCategories(
          snap.docs.map((d) =>
            normalizeCategoryDoc(d.id, d.data() as Record<string, unknown>)
          )
        )
      );
    },
    () => {
      onData(DEFAULT_FALLBACK_CATEGORIES);
    }
  );
}

// ---------------------------------------------------------------------------
// STOREFRONT SETTINGS (Hero image, site title, trust badges, delivery info)
// ---------------------------------------------------------------------------

const VALID_BADGE_ICONS = new Set<TrustBadgeIcon>([
  "store",
  "credit-card",
  "truck",
  "map-pin",
  "shield-check",
  "sparkles",
  "clock",
  "award",
]);

function normalizeTrustBadges(raw: unknown): TrustBadgeItem[] {
  if (!Array.isArray(raw)) return DEFAULT_STOREFRONT_SETTINGS.trustBadges;
  const parsed = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const rawIcon = String(item.icon || "truck").trim() as TrustBadgeIcon;
      return {
        id: String(item.id || `badge-${idx}`),
        title: String(item.title || "").trim(),
        desc: String(item.desc || "").trim(),
        icon: VALID_BADGE_ICONS.has(rawIcon) ? rawIcon : "truck",
      };
    })
    .filter((b) => b.title.length > 0);
  return parsed.length > 0 ? parsed : DEFAULT_STOREFRONT_SETTINGS.trustBadges;
}

export function normalizeStorefrontSettings(
  raw?: Record<string, unknown> | null
): StorefrontSettings {
  if (!raw) return DEFAULT_STOREFRONT_SETTINGS;
  const d = DEFAULT_STOREFRONT_SETTINGS;

  const announcements = Array.isArray(raw.announcements)
    ? raw.announcements.map((a) => String(a).trim()).filter(Boolean)
    : d.announcements;

  const threshold = Number(raw.freeShippingThresholdINR);
  const fee = Number(raw.shippingFeeINR);

  return {
    siteTitle: String(raw.siteTitle || "").trim() || d.siteTitle,
    brandName: String(raw.brandName || "").trim() || d.brandName,
    brandSubtitle: String(raw.brandSubtitle || "").trim() || d.brandSubtitle,
    heroImage: String(raw.heroImage || "").trim() || d.heroImage,
    heroBadge: String(raw.heroBadge || "").trim() || d.heroBadge,
    heroTitle: String(raw.heroTitle || "").trim() || d.heroTitle,
    heroSubtitle: String(raw.heroSubtitle || "").trim() || d.heroSubtitle,
    heroPrimaryCta: String(raw.heroPrimaryCta || "").trim() || d.heroPrimaryCta,
    heroSecondaryCta:
      String(raw.heroSecondaryCta || "").trim() || d.heroSecondaryCta,
    deliveryTimelineLabel:
      String(raw.deliveryTimelineLabel || "").trim() || d.deliveryTimelineLabel,
    freeShippingThresholdINR:
      Number.isFinite(threshold) && threshold >= 0
        ? threshold
        : d.freeShippingThresholdINR,
    shippingFeeINR:
      Number.isFinite(fee) && fee >= 0 ? fee : d.shippingFeeINR,
    trustBadges: normalizeTrustBadges(raw.trustBadges),
    announcements: announcements.length > 0 ? announcements : d.announcements,
    footerTagline: String(raw.footerTagline || "").trim() || d.footerTagline,
    footerDescription:
      String(raw.footerDescription || "").trim() || d.footerDescription,
    promiseTitle: String(raw.promiseTitle || "").trim() || d.promiseTitle,
    promiseDescription:
      String(raw.promiseDescription || "").trim() || d.promiseDescription,
    apiBaseUrl: typeof raw.apiBaseUrl === "string" ? raw.apiBaseUrl.trim() : "",
    notifyOnNewOrder: raw.notifyOnNewOrder !== false,
    notifyOnUserSignIn: raw.notifyOnUserSignIn !== false,
    notifyOnOrderCancel: raw.notifyOnOrderCancel !== false,
  };
}

export function subscribeToStorefrontSettings(
  onData: (settings: StorefrontSettings) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  return onSnapshot(
    doc(db, "settings", "storefront"),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_STOREFRONT_SETTINGS);
        return;
      }
      onData(normalizeStorefrontSettings(snap.data() as Record<string, unknown>));
    },
    () => {
      onData(DEFAULT_STOREFRONT_SETTINGS);
    }
  );
}

// ---------------------------------------------------------------------------
// ORDERS
// ---------------------------------------------------------------------------

export async function createOrderInFirestore(
  orderData: Omit<Order, "id">
): Promise<Order> {
  const localOrder: Order = { id: `ORD-${Date.now()}`, ...orderData };

  if (isFirebaseConfigured && db) {
    try {
      const normalizedFirestoreOrder = {
        orderNumber: orderData.orderNumber,
        userId: orderData.userId,
        customerName: orderData.customerName || "",
        customerEmail: orderData.customerEmail || "",
        customerPhone: orderData.customerPhone || "",
        items: orderData.items,
        subtotalINR: orderData.subtotalINR,
        discountINR: orderData.discountINR ?? 0,
        promoCode: orderData.promoCode ?? "",
        shippingINR: orderData.shippingINR,
        totalINR: orderData.totalINR,
        currency: orderData.currency,
        paymentMethod: orderData.paymentMethod,
        status: orderData.status,
        deliveryAddress: {
          fullName: orderData.customerName || orderData.deliveryAddress.fullName || "",
          email: orderData.customerEmail || orderData.deliveryAddress.email || "",
          phone: orderData.customerPhone || orderData.deliveryAddress.phone || "",
          street: orderData.deliveryAddress.street,
          landmark: orderData.deliveryAddress.landmark,
          city: orderData.deliveryAddress.city,
          state: orderData.deliveryAddress.state,
          pincode: orderData.deliveryAddress.pincode,
        },
        location: orderData.location,
        notes: orderData.notes,
        createdAt: orderData.createdAt,
      };
      const ordersRef = collection(db, "orders");
      const docRef = await addDoc(ordersRef, normalizedFirestoreOrder);
      return { id: docRef.id, ...orderData };
    } catch {
      return localOrder;
    }
  }

  return localOrder;
}

export async function fetchUserOrders(userId: string): Promise<Order[]> {
  if (!isFirebaseConfigured || !db || !userId) return [];
  try {
    const [snap, userProfile] = await Promise.all([
      getDocs(query(collection(db, "orders"), where("userId", "==", userId))),
      fetchUserProfile(userId),
    ]);

    return snap.docs
      .map((d) => {
        const raw = d.data() as Omit<Order, "id">;
        return {
          id: d.id,
          ...raw,
          customerName:
            raw.customerName ||
            raw.deliveryAddress?.fullName ||
            userProfile?.displayName ||
            "",
          customerEmail:
            raw.customerEmail ||
            raw.deliveryAddress?.email ||
            userProfile?.email ||
            "",
          customerPhone:
            raw.customerPhone ||
            raw.deliveryAddress?.phone ||
            userProfile?.phone ||
            "",
        };
      })
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  } catch {
    return [];
  }
}

export async function cancelCodOrderInFirestore(
  orderId: string,
  reason = "Cancelled by customer before admin acceptance"
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db || orderId.startsWith("ORD-")) {
    return { ok: true };
  }
  try {
    await updateDoc(doc(db, "orders", orderId), {
      status: "cancelled",
      cancelledAt: new Date().toISOString(),
      cancelReason: reason,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cancellation failed";
    return { ok: false, error: msg };
  }
}

export async function createVideoCallRequest(
  request: Omit<VideoCallRequest, "id" | "createdAt">
): Promise<VideoCallRequest> {
  const createdAt = new Date().toISOString();
  const payload = { ...request, createdAt };
  if (isFirebaseConfigured && db) {
    try {
      const docRef = await addDoc(collection(db, "videoCallRequests"), payload);
      return { id: docRef.id, ...payload };
    } catch {
      return { id: `VC-${Date.now()}`, ...payload };
    }
  }
  return { id: `VC-${Date.now()}`, ...payload };
}
