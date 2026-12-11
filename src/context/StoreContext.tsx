"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  auth,
  cancelCodOrderInFirestore,
  extractSavedLocationsFromOrders,
  fetchUserOrders,
  fetchUserProfile,
  isFirebaseConfigured,
  logoutFirebase,
  mergeSavedLocations,
  normalizeSavedLocation,
  normalizeUserProfile,
  notifyAdminUserLogin,
  signInWithGoogleOneTapCredential,
  signInWithProvider,
  subscribeToCategories,
  subscribeToProducts,
  subscribeToStorefrontSettings,
  syncUserCartAndFavorites,
  triggerWelcomeEmail,
  updateUserProfileDetails,
} from "@/lib/firebase";
import { DEFAULT_FALLBACK_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/catalog";
import { DEFAULT_STOREFRONT_SETTINGS } from "@/lib/site";
import {
  CartItem,
  CatalogCategory,
  CurrencyCode,
  Order,
  OrderLocation,
  Product,
  SavedLocation,
  StorefrontSettings,
  UserAddress,
  UserProfile,
} from "@/types";

interface ToastMessage {
  id: number;
  text: string;
  tone?: "success" | "info" | "error";
}

interface StoreContextValue {
  products: Product[];
  categories: CatalogCategory[];
  settings: StorefrontSettings;
  loadingProducts: boolean;
  loadingCategories: boolean;
  user: UserProfile | null;
  authLoading: boolean;
  isFirebaseReady: boolean;
  cart: CartItem[];
  favorites: string[];
  orders: Order[];
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  promoCode: string;
  promoDiscountPercent: number;
  applyPromoCode: (code: string) => boolean;
  clearPromoCode: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: string;
  setSelectedCategory: (slug: string) => void;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  videoCallModalOpen: boolean;
  setVideoCallModalOpen: (open: boolean) => void;
  visualSearchOpen: boolean;
  setVisualSearchOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number, selectedFinish?: string) => void;
  updateCartQuantity: (productId: string, selectedFinish: string, qty: number) => void;
  removeFromCart: (productId: string, selectedFinish: string) => void;
  clearCart: () => void;
  toggleFavorite: (productId: string) => void;
  isFavorite: (productId: string) => boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithGoogleOneTap: (idToken: string) => Promise<void>;
  loginWithFacebook: () => Promise<void>;
  loginDemoCustomer: (
    name: string,
    email: string,
    provider: "google" | "google-onetap" | "facebook",
    phone?: string
  ) => Promise<void>;
  updateCustomerProfile: (details: {
    displayName?: string;
    email?: string;
    phone?: string;
    address?: UserAddress;
    lastLocation?: OrderLocation;
    savedLocations?: SavedLocation[];
  }) => Promise<void>;
  savedLocations: SavedLocation[];
  saveDeliveryLocation: (
    entry: Omit<SavedLocation, "id" | "lastUsedAt"> & {
      id?: string;
      lastUsedAt?: string;
    }
  ) => Promise<void>;
  removeSavedLocation: (id: string) => Promise<void>;
  logout: () => Promise<void>;
  addLocalOrder: (order: Order) => void;
  cancelOrder: (orderId: string, reason?: string) => Promise<boolean>;
  refreshOrders: () => Promise<void>;
  showToast: (text: string, tone?: "success" | "info" | "error") => void;
  cartCount: number;
  cartSubtotalINR: number;
  cartDiscountINR: number;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const LS_CART = "sona_jewellers_cart_v1";
const LS_FAVS = "sona_jewellers_favs_v1";
const LS_CURRENCY = "sona_jewellers_currency_v1";
const LS_DEMO_USER = "sona_jewellers_demo_user_v1";
const LS_ORDERS = "sona_jewellers_orders_v1";
const LS_PROMO = "sona_jewellers_promo_v1";
const LS_SAVED_LOCATIONS = "sona_jewellers_saved_locations_v1";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] =
    useState<CatalogCategory[]>(DEFAULT_FALLBACK_CATEGORIES);
  const [settings, setSettings] = useState<StorefrontSettings>(
    DEFAULT_STOREFRONT_SETTINGS
  );
  const [loadingProducts, setLoadingProducts] = useState(isFirebaseConfigured);
  const [loadingCategories, setLoadingCategories] = useState(
    isFirebaseConfigured
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() =>
    Boolean(isFirebaseConfigured && auth)
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [localSavedLocations, setLocalSavedLocations] = useState<SavedLocation[]>([]);
  const [currency, setCurrencyState] = useState<CurrencyCode>("INR");
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscountPercent, setPromoDiscountPercent] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [videoCallModalOpen, setVideoCallModalOpen] = useState(false);
  const [visualSearchOpen, setVisualSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const storageHydratedRef = useRef(false);

  const showToast = useCallback(
    (text: string, tone: "success" | "info" | "error" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Sync browser tab title with Storefront Settings from Firestore
  useEffect(() => {
    if (settings.siteTitle && typeof document !== "undefined") {
      document.title = settings.siteTitle;
    }
  }, [settings.siteTitle]);

  // Load initial localStorage + live Firestore subscriptions
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const savedCart = localStorage.getItem(LS_CART);
        if (savedCart) setCart(JSON.parse(savedCart));

        const savedFavs = localStorage.getItem(LS_FAVS);
        if (savedFavs) setFavorites(JSON.parse(savedFavs));

        const savedPromo = localStorage.getItem(LS_PROMO);
        if (savedPromo && savedPromo.toUpperCase() === "SONA10") {
          setPromoCode("SONA10");
          setPromoDiscountPercent(10);
        }

        const savedCurrency = localStorage.getItem(
          LS_CURRENCY
        ) as CurrencyCode | null;
        if (
          savedCurrency &&
          ["INR", "USD", "GBP", "AED"].includes(savedCurrency)
        ) {
          setCurrencyState(savedCurrency);
        }

        const savedOrders = localStorage.getItem(LS_ORDERS);
        if (savedOrders) setOrders(JSON.parse(savedOrders));

        const savedLocsRaw = localStorage.getItem(LS_SAVED_LOCATIONS);
        if (savedLocsRaw) {
          const parsedLocs = JSON.parse(savedLocsRaw) as SavedLocation[];
          setLocalSavedLocations(mergeSavedLocations(parsedLocs, []));
        }

        const savedDemoUser = localStorage.getItem(LS_DEMO_USER);
        if (savedDemoUser && !isFirebaseConfigured) {
          const parsed = JSON.parse(savedDemoUser) as Partial<UserProfile>;
          setUser(
            normalizeUserProfile(parsed.uid || `demo-${Date.now()}`, parsed)
          );
        }
      } catch {
        // ignore storage errors
      } finally {
        storageHydratedRef.current = true;
      }
    });

    const unsubProducts = subscribeToProducts(
      (list) => {
        setProducts(list);
        setLoadingProducts(false);
      },
      () => setLoadingProducts(false)
    );
    const unsubCategories = subscribeToCategories((list) => {
      setCategories(list);
      setLoadingCategories(false);
    });
    const unsubSettings = subscribeToStorefrontSettings((nextSettings) => {
      setSettings(nextSettings);
    });

    if (!unsubProducts) {
      Promise.resolve().then(() => setLoadingProducts(false));
    }
    if (!unsubCategories) {
      Promise.resolve().then(() => setLoadingCategories(false));
    }

    return () => {
      unsubProducts?.();
      unsubCategories?.();
      unsubSettings?.();
    };
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthLoading(false);
        return;
      }
      try {
        const profile = await fetchUserProfile(fbUser.uid);
        const providerId = fbUser.providerData?.[0]?.providerId || "";
        const resolvedProfile = profile
          ? profile
          : normalizeUserProfile(fbUser.uid, {
              email: fbUser.email || "",
              displayName: fbUser.displayName || "Sona Patron",
              phone: fbUser.phoneNumber || "",
              photoURL: fbUser.photoURL || "",
              provider: providerId.includes("facebook")
                ? "facebook"
                : "google",
              welcomeEmailSent: true,
            });

        if (resolvedProfile.cart?.length) setCart(resolvedProfile.cart);
        if (resolvedProfile.favorites?.length) {
          setFavorites(resolvedProfile.favorites);
        }

        const remoteOrders = await fetchUserOrders(fbUser.uid);
        if (remoteOrders.length) setOrders(remoteOrders);

        // Backfill past order locations into user's Firestore savedLocations
        const fromOrders = extractSavedLocationsFromOrders(remoteOrders);
        const existingSaved = resolvedProfile.savedLocations ?? [];
        const mergedSaved = mergeSavedLocations(existingSaved, fromOrders);

        if (mergedSaved.length > existingSaved.length) {
          const latestLoc =
            resolvedProfile.lastLocation ?? mergedSaved[0]?.location;
          const nextProfile = normalizeUserProfile(fbUser.uid, {
            ...resolvedProfile,
            savedLocations: mergedSaved,
            ...(latestLoc ? { lastLocation: latestLoc } : {}),
          });
          setUser(nextProfile);
          void updateUserProfileDetails(fbUser.uid, {
            savedLocations: mergedSaved,
            ...(latestLoc ? { lastLocation: latestLoc } : {}),
          });
        } else {
          setUser(resolvedProfile);
        }
      } catch (err) {
        console.warn("Auth listener fallback:", err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  // Persist cart & favorites
  useEffect(() => {
    if (!storageHydratedRef.current) return;
    try {
      localStorage.setItem(LS_CART, JSON.stringify(cart));
    } catch {
      // ignore
    }
    if (user?.uid && isFirebaseConfigured) {
      syncUserCartAndFavorites(user.uid, { cart });
    }
  }, [cart, user?.uid]);

  useEffect(() => {
    if (!storageHydratedRef.current) return;
    try {
      localStorage.setItem(LS_FAVS, JSON.stringify(favorites));
    } catch {
      // ignore
    }
    if (user?.uid && isFirebaseConfigured) {
      syncUserCartAndFavorites(user.uid, { favorites });
    }
  }, [favorites, user?.uid]);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(LS_CURRENCY, next);
    } catch {
      // ignore
    }
  }, []);

  const applyPromoCode = useCallback(
    (rawCode: string) => {
      const clean = rawCode.trim().toUpperCase();
      if (clean === "SONA10") {
        setPromoCode("SONA10");
        setPromoDiscountPercent(10);
        try {
          localStorage.setItem(LS_PROMO, "SONA10");
        } catch {
          // ignore
        }
        showToast("SONA10 applied — 10% Bridal Privilege savings unlocked!");
        return true;
      }
      showToast("Try promo code SONA10 for 10% off your order", "info");
      return false;
    },
    [showToast]
  );

  const clearPromoCode = useCallback(() => {
    setPromoCode("");
    setPromoDiscountPercent(0);
    try {
      localStorage.removeItem(LS_PROMO);
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    (product: Product, quantity = 1, selectedFinish?: string) => {
      const finish =
        selectedFinish || product.metalFinishes[0] || "22K Antique Gold";
      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (i) => i.productId === product.id && i.selectedFinish === finish
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + quantity,
          };
          return updated;
        }
        return [
          ...prev,
          { productId: product.id, quantity, selectedFinish: finish, product },
        ];
      });
      showToast(`Added "${product.name}" to your bag`);
      setCartDrawerOpen(true);
    },
    [showToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, selectedFinish: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) =>
          prev.filter(
            (i) =>
              !(
                i.productId === productId &&
                i.selectedFinish === selectedFinish
              )
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.selectedFinish === selectedFinish
            ? { ...i, quantity: qty }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback(
    (productId: string, selectedFinish: string) => {
      setCart((prev) =>
        prev.filter(
          (i) =>
            !(i.productId === productId && i.selectedFinish === selectedFinish)
        )
      );
      showToast("Item removed from bag", "info");
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    clearPromoCode();
  }, [clearPromoCode]);

  const toggleFavorite = useCallback(
    (productId: string) => {
      setFavorites((prev) => {
        const exists = prev.includes(productId);
        const next = exists
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];
        showToast(
          exists ? "Removed from Wishlist" : "Saved to your Wishlist",
          exists ? "info" : "success"
        );
        return next;
      });
    },
    [showToast]
  );

  const isFavorite = useCallback(
    (productId: string) => favorites.includes(productId),
    [favorites]
  );

  const applyAuthenticatedProfile = useCallback(
    (profile: UserProfile, isNewOrWelcomeSent: boolean) => {
      setUser(profile);
      if (profile.cart?.length) setCart(profile.cart);
      if (profile.favorites?.length) setFavorites(profile.favorites);
      setAuthModalOpen(false);
      showToast(
        isNewOrWelcomeSent
          ? `Welcome ${profile.displayName}! A welcome email has been dispatched.`
          : `Welcome back, ${profile.displayName}`
      );
    },
    [showToast]
  );

  const loginWithGoogle = useCallback(async () => {
    const { profile, isNewOrWelcomeSent } = await signInWithProvider("google");
    applyAuthenticatedProfile(profile, isNewOrWelcomeSent);
  }, [applyAuthenticatedProfile]);

  const loginWithFacebook = useCallback(async () => {
    const { profile, isNewOrWelcomeSent } = await signInWithProvider("facebook");
    applyAuthenticatedProfile(profile, isNewOrWelcomeSent);
  }, [applyAuthenticatedProfile]);

  const loginDemoCustomer = useCallback(
    async (
      name: string,
      email: string,
      provider: "google" | "google-onetap" | "facebook",
      phone = ""
    ) => {
      const demoProfile = normalizeUserProfile(
        `demo-${provider}-${Date.now()}`,
        {
          email,
          displayName: name,
          phone,
          provider,
          welcomeEmailSent: true,
          favorites,
          cart,
        }
      );
      setUser(demoProfile);
      try {
        localStorage.setItem(LS_DEMO_USER, JSON.stringify(demoProfile));
      } catch {
        // ignore
      }
      await triggerWelcomeEmail(email, demoProfile.displayName, provider);
      void notifyAdminUserLogin({
        uid: demoProfile.uid,
        email,
        displayName: demoProfile.displayName,
        provider,
      });
      setAuthModalOpen(false);
      showToast(`Signed in as ${demoProfile.displayName}. Welcome email sent!`);
    },
    [cart, favorites, showToast]
  );

  const loginWithGoogleOneTap = useCallback(
    async (idToken: string) => {
      if (isFirebaseConfigured) {
        const { profile, isNewOrWelcomeSent } =
          await signInWithGoogleOneTapCredential(idToken);
        applyAuthenticatedProfile(profile, isNewOrWelcomeSent);
        return;
      }

      const parts = idToken.split(".");
      if (parts.length < 2) throw new Error("Invalid One-Tap token");
      const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const decoded = JSON.parse(atob(base64)) as {
        name?: string;
        email?: string;
      };
      await loginDemoCustomer(
        decoded.name || "Sona Patron",
        decoded.email || "",
        "google-onetap"
      );
    },
    [applyAuthenticatedProfile, loginDemoCustomer]
  );

  const updateCustomerProfile = useCallback(
    async (details: {
      displayName?: string;
      email?: string;
      phone?: string;
      address?: UserAddress;
      lastLocation?: OrderLocation;
      savedLocations?: SavedLocation[];
    }) => {
      if (!user) return;
      const updated = normalizeUserProfile(user.uid, {
        ...user,
        ...(details.displayName !== undefined
          ? { displayName: details.displayName }
          : {}),
        ...(details.email !== undefined ? { email: details.email } : {}),
        ...(details.phone !== undefined ? { phone: details.phone } : {}),
        ...(details.address !== undefined ? { address: details.address } : {}),
        ...(details.lastLocation !== undefined
          ? { lastLocation: details.lastLocation }
          : {}),
        ...(details.savedLocations !== undefined
          ? { savedLocations: details.savedLocations }
          : {}),
        lastLoginAt: new Date().toISOString(),
      });
      setUser(updated);
      try {
        if (updated.savedLocations) {
          setLocalSavedLocations(updated.savedLocations);
          localStorage.setItem(
            LS_SAVED_LOCATIONS,
            JSON.stringify(updated.savedLocations)
          );
        }
        if (!isFirebaseConfigured) {
          localStorage.setItem(LS_DEMO_USER, JSON.stringify(updated));
        }
      } catch {
        // ignore
      }
      if (isFirebaseConfigured) {
        await updateUserProfileDetails(user.uid, details);
      }
    },
    [user]
  );

  const savedLocations = useMemo(() => {
    const fromOrders = extractSavedLocationsFromOrders(orders);
    return mergeSavedLocations(
      user?.savedLocations ?? localSavedLocations,
      fromOrders
    );
  }, [orders, user?.savedLocations, localSavedLocations]);

  const saveDeliveryLocation = useCallback(
    async (
      entry: Omit<SavedLocation, "id" | "lastUsedAt"> & {
        id?: string;
        lastUsedAt?: string;
      }
    ) => {
      const normalized = normalizeSavedLocation({
        ...entry,
        lastUsedAt: entry.lastUsedAt || new Date().toISOString(),
      });
      if (!normalized) return;

      const merged = mergeSavedLocations(savedLocations, [normalized]);
      setLocalSavedLocations(merged);
      try {
        localStorage.setItem(LS_SAVED_LOCATIONS, JSON.stringify(merged));
      } catch {
        // ignore
      }

      if (user) {
        await updateCustomerProfile({
          lastLocation: normalized.location,
          savedLocations: merged,
          address: {
            street: normalized.street,
            landmark: normalized.landmark,
            city: normalized.city,
            state: normalized.state,
            pincode: normalized.pincode,
          },
        });
      }
    },
    [savedLocations, updateCustomerProfile, user]
  );

  const removeSavedLocation = useCallback(
    async (id: string) => {
      const filtered = (user?.savedLocations ?? localSavedLocations).filter(
        (loc) => loc.id !== id
      );
      setLocalSavedLocations(filtered);
      try {
        localStorage.setItem(LS_SAVED_LOCATIONS, JSON.stringify(filtered));
      } catch {
        // ignore
      }
      if (user) {
        await updateCustomerProfile({ savedLocations: filtered });
      }
    },
    [localSavedLocations, updateCustomerProfile, user]
  );

  const logout = useCallback(async () => {
    await logoutFirebase();
    setUser(null);
    try {
      localStorage.removeItem(LS_DEMO_USER);
    } catch {
      // ignore
    }
    showToast("Signed out safely", "info");
  }, [showToast]);

  const addLocalOrder = useCallback((order: Order) => {
    setOrders((prev) => {
      const next = [order, ...prev];
      try {
        localStorage.setItem(LS_ORDERS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const cancelOrder = useCallback(
    async (
      orderId: string,
      reason = "Cancelled by customer before acceptance"
    ) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return false;

      if (target.paymentMethod !== "COD") {
        showToast(
          "Only Cash on Delivery (COD) orders can be cancelled here.",
          "error"
        );
        return false;
      }

      if (target.status !== "pending") {
        showToast(
          "This order has already been accepted by Sona Jewellers and cannot be cancelled.",
          "error"
        );
        return false;
      }

      const res = await cancelCodOrderInFirestore(orderId, reason);
      if (!res.ok) {
        showToast(
          "Could not cancel order — it may have just been accepted by the atelier.",
          "error"
        );
        return false;
      }

      const cancelledAt = new Date().toISOString();
      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "cancelled" as const,
                cancelledAt,
                cancelReason: reason,
              }
            : o
        );
        try {
          localStorage.setItem(LS_ORDERS, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      fetch("/api/orders/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: target.id,
          orderNumber: target.orderNumber,
          userId: target.userId,
          status: "cancelled",
          customerEmail: target.customerEmail || user?.email || "",
          customerName: target.customerName || user?.displayName || "",
          paymentMethod: target.paymentMethod,
          totalINR: target.totalINR,
          cancelledBy: "customer",
          reason,
        }),
      }).catch(() => {});

      showToast(`COD Order ${target.orderNumber} cancelled.`);
      return true;
    },
    [orders, showToast, user?.displayName, user?.email]
  );

  const refreshOrders = useCallback(async () => {
    if (user?.uid && isFirebaseConfigured) {
      const remote = await fetchUserOrders(user.uid);
      if (remote.length) setOrders(remote);
    }
  }, [user]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotalINR = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + item.product.priceINR * item.quantity,
        0
      ),
    [cart]
  );

  const cartDiscountINR = useMemo(
    () =>
      promoDiscountPercent > 0
        ? Math.round((cartSubtotalINR * promoDiscountPercent) / 100)
        : 0,
    [cartSubtotalINR, promoDiscountPercent]
  );

  const value: StoreContextValue = {
    products,
    categories,
    settings,
    loadingProducts,
    loadingCategories,
    user,
    authLoading,
    isFirebaseReady: isFirebaseConfigured,
    cart,
    favorites,
    orders,
    currency,
    setCurrency,
    promoCode,
    promoDiscountPercent,
    applyPromoCode,
    clearPromoCode,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    cartDrawerOpen,
    setCartDrawerOpen,
    authModalOpen,
    setAuthModalOpen,
    videoCallModalOpen,
    setVideoCallModalOpen,
    visualSearchOpen,
    setVisualSearchOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleFavorite,
    isFavorite,
    loginWithGoogle,
    loginWithGoogleOneTap,
    loginWithFacebook,
    loginDemoCustomer,
    updateCustomerProfile,
    savedLocations,
    saveDeliveryLocation,
    removeSavedLocation,
    logout,
    addLocalOrder,
    cancelOrder,
    refreshOrders,
    showToast,
    cartCount,
    cartSubtotalINR,
    cartDiscountINR,
  };

  return (
    <StoreContext.Provider value={value}>
      {children}
      {/* Editorial Toast Stack */}
      <div
        aria-live="polite"
        className="fixed top-20 right-4 z-[90] flex flex-col gap-2 max-w-xs w-full pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-2xl px-4 py-3 text-sm font-medium shadow-lg border transition-all ${
              toast.tone === "error"
                ? "bg-[#B52B4B] text-white border-[#9E223F]"
                : toast.tone === "info"
                  ? "bg-white text-[#2A181D] border-[#E6D5CF]"
                  : "bg-[#FBEAE3] text-[#2A181D] border-[#B52B4B]/30"
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
