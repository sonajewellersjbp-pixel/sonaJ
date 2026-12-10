"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  Coins,
  Grid2X2,
  Heart,
  Home,
  LogOut,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  User,
  Video,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { CURRENCIES, formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";
import { createVideoCallRequest } from "@/lib/firebase";
import { SHOP_DETAILS } from "@/lib/site";
import {
  GoogleOneTap,
  triggerGoogleOneTapPrompt,
} from "@/components/GoogleOneTap";
import { CurrencyCode } from "@/types";

export function OverlaysAndFloaters() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    settings,
    isFirebaseReady,
    cart,
    favorites,
    categories,
    currency,
    setCurrency,
    cartDrawerOpen,
    setCartDrawerOpen,
    authModalOpen,
    setAuthModalOpen,
    videoCallModalOpen,
    setVideoCallModalOpen,
    visualSearchOpen,
    setVisualSearchOpen,
    updateCartQuantity,
    removeFromCart,
    loginWithGoogle,
    loginDemoCustomer,
    updateCustomerProfile,
    logout,
    setSearchQuery,
    showToast,
    cartCount,
    cartSubtotalINR,
  } = useStore();

  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [demoName, setDemoName] = useState("Ananya Sharma");
  const [demoEmail, setDemoEmail] = useState("ananya@example.com");
  const [demoPhone, setDemoPhone] = useState("");
  const [profilePhoneDraft, setProfilePhoneDraft] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [vcName, setVcName] = useState<string | null>(null);
  const [vcPhone, setVcPhone] = useState<string | null>(null);
  const [vcDate, setVcDate] = useState("");
  const [vcSlot, setVcSlot] = useState("11:00 AM - 12:00 PM IST");
  const [vcCategory, setVcCategory] = useState<string | null>(null);
  const [vcSubmitting, setVcSubmitting] = useState(false);
  const [vcSubmitted, setVcSubmitted] = useState(false);

  const resolvedVcName = vcName ?? user?.displayName ?? "";
  const resolvedVcPhone = vcPhone ?? user?.phone ?? "";
  const resolvedVcCategory =
    vcCategory ?? categories[0]?.title ?? "One Gram Jewellery";

  const whatsappNum = SHOP_DETAILS.whatsappNumber;

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "FIREBASE_NOT_CONFIGURED") {
        showToast(
          "Instant social sign-in is temporarily unavailable — please use Quick Customer Sign-In below!",
          "info"
        );
      } else {
        showToast(
          "Google sign-in was cancelled or blocked.",
          "error"
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDemoSubmit = async (
    e: React.FormEvent,
    provider: "google"
  ) => {
    e.preventDefault();
    if (!demoEmail.trim()) return;
    setAuthBusy(true);
    try {
      await loginDemoCustomer(
        demoName.trim() || "Sona Patron",
        demoEmail.trim(),
        provider,
        demoPhone.trim()
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfilePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const nextPhone = (profilePhoneDraft ?? user.phone ?? "").trim();
    setSavingProfile(true);
    try {
      await updateCustomerProfile({ phone: nextPhone });
      setProfilePhoneDraft(null);
      showToast("Mobile number saved to your Patron profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleVideoCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (vcSubmitting) return;
    setVcSubmitting(true);
    try {
      await createVideoCallRequest({
        name: resolvedVcName.trim() || "Guest Patron",
        phone: resolvedVcPhone.trim(),
        preferredDate: vcDate || "Tomorrow",
        preferredSlot: vcSlot,
        interestCategory: resolvedVcCategory,
      });
      setVcSubmitted(true);
      showToast("Live Video Styling Call booked! Our stylist will WhatsApp you shortly.");
    } finally {
      setVcSubmitting(false);
    }
  };

  const handleVisualTagSelect = (tag: string) => {
    setSearchQuery(tag);
    setVisualSearchOpen(false);
    showToast(`Visual Match: Showing "${tag}" pieces`);
    if (pathname !== "/") router.push("/#collection");
  };

  const handleVisualFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    let keyword = "One Gram Jewellery";
    if (lower.includes("jhumka") || lower.includes("ear")) keyword = "Earrings";
    else if (lower.includes("rajwadi") || lower.includes("choker")) keyword = "Rajwadi Jewellery";
    else if (lower.includes("ad") || lower.includes("diamond")) keyword = "AD Jewellery";
    else if (lower.includes("mosonite") || lower.includes("moissanite")) keyword = "Monzonite & Mosonite";
    else if (lower.includes("south")) keyword = "South Indian Necklace";
    else if (lower.includes("classic")) keyword = "Semi Classic Sets";
    else if (lower.includes("bangle") || lower.includes("kada")) keyword = "Bangles & Kadas";
    else if (lower.includes("kaan") || lower.includes("bahubali")) keyword = "Bahubali Kaanchain";
    else if (lower.includes("combo")) keyword = "Combo Sets";
    else if (lower.includes("daily")) keyword = "Daily Wear Earrings";
    handleVisualTagSelect(keyword);
  };

  return (
    <>
      <GoogleOneTap />
      {/* 1. Floating INR Currency Selector */}
      <div className="fixed bottom-20 left-4 md:bottom-6 md:left-6 z-40">
        {currencyOpen && (
          <div className="mb-2 rounded-2xl bg-white border border-[#E6D5CF] shadow-xl p-1.5 w-36">
            {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setCurrency(code);
                  setCurrencyOpen(false);
                  showToast(`Prices switched to ${CURRENCIES[code].label}`, "info");
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                  currency === code
                    ? "bg-[#B52B4B] text-white"
                    : "text-[#2A181D] hover:bg-[#FBEAE3]"
                }`}
              >
                <span>{CURRENCIES[code].code}</span>
                <span>{CURRENCIES[code].symbol}</span>
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setCurrencyOpen((o) => !o)}
          className="inline-flex items-center gap-2 rounded-full bg-white/95 backdrop-blur border border-[#E6D5CF] shadow-lg px-3.5 py-2 text-xs font-semibold text-[#2A181D] hover:border-[#B52B4B] transition"
        >
          <Coins className="w-3.5 h-3.5 text-[#B52B4B]" strokeWidth={1.6} />
          <span>
            {CURRENCIES[currency].symbol} {CURRENCIES[currency].code}
          </span>
        </button>
      </div>

      {/* 2. Stacked Video Call + WhatsApp Buttons */}
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 flex flex-col items-end gap-2.5">
        <button
          type="button"
          onClick={() => {
            setVcSubmitted(false);
            setVideoCallModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white shadow-lg px-4 py-2.5 text-xs font-semibold tracking-wide transition transform hover:-translate-y-0.5"
        >
          <Video className="w-4 h-4" strokeWidth={1.6} />
          <span>Book Live Video Call</span>
        </button>

        <a
          href={`https://wa.me/${whatsappNum}?text=${encodeURIComponent(
            "Namaste Sona Jewellers! I would like styling & order assistance."
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="inline-flex items-center gap-2 rounded-full bg-[#1F7A4C] hover:bg-[#17613B] text-white shadow-lg px-4 py-2.5 text-xs font-semibold transition transform hover:-translate-y-0.5"
        >
          <MessageCircle className="w-4 h-4" strokeWidth={1.7} />
          <span>WhatsApp Atelier</span>
        </a>
      </div>

      {/* 3. Mobile Bottom Nav */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[#FBEAE3] border-t border-[#E6D5CF] shadow-[0_-4px_20px_rgba(42,24,29,0.08)]"
      >
        <div className="grid grid-cols-5 h-16">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              pathname === "/" ? "text-[#B52B4B]" : "text-[#4A2E35]"
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={1.4} />
            <span>Home</span>
          </Link>

          <Link
            href="/#catalog"
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#4A2E35]"
          >
            <Grid2X2 className="w-5 h-5" strokeWidth={1.4} />
            <span>Catalog</span>
          </Link>

          <Link
            href="/wishlist"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              pathname === "/wishlist" ? "text-[#B52B4B]" : "text-[#4A2E35]"
            }`}
          >
            <div className="relative">
              <Heart className="w-5 h-5" strokeWidth={1.4} />
              {favorites.length > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D92D20] text-white text-[9px] font-bold flex items-center justify-center">
                  {favorites.length}
                </span>
              )}
            </div>
            <span>Saved</span>
          </Link>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#4A2E35]"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5" strokeWidth={1.4} />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D92D20] text-white text-[9px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </div>
            <span>Bag</span>
          </button>

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#4A2E35]"
          >
            <div className="relative">
              <User className="w-5 h-5" strokeWidth={1.4} />
              {!user && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#D92D20]" />
              )}
            </div>
            <span>{user ? "Profile" : "Sign In"}</span>
          </button>
        </div>
      </nav>

      {/* 4. Cart Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setCartDrawerOpen(false)}
          />
          <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#E6D5CF]">
            <div className="bg-[#FBEAE3] px-5 py-4 border-b border-[#E6D5CF] flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                  Your Trousseau Bag
                </h2>
                <p className="text-xs text-[#6E4D55]">
                  {cartCount} {cartCount === 1 ? "piece" : "pieces"} selected • Cash on Delivery eligible
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close cart drawer"
                className="p-2 rounded-full hover:bg-white/70 text-[#2A181D]"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <ShoppingBag
                    className="w-12 h-12 text-[#B52B4B]/40 mx-auto mb-3"
                    strokeWidth={1.2}
                  />
                  <p className="font-editorial text-xl font-semibold text-[#2A181D]">
                    Your jewellery bag is empty
                  </p>
                  <p className="text-xs text-[#6E4D55] mt-1 mb-5">
                    Explore handcrafted Kundan sets, Polki chokers, and heirloom bangles.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartDrawerOpen(false);
                      router.push("/#catalog");
                    }}
                    className="rounded-full bg-[#B52B4B] text-white px-6 py-2.5 text-xs font-semibold"
                  >
                    Explore Catalog
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.selectedFinish}`}
                    className="flex gap-3.5 p-3 rounded-2xl border border-[#E6D5CF] bg-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveImageUrl(item.product.images[0])}
                      alt={item.product.name}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = "1";
                          img.src = FALLBACK_PRODUCT_IMAGE;
                        }
                      }}
                      className="w-20 h-24 rounded-xl object-cover border border-[#E6D5CF] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/products/${item.product.id}`}
                        onClick={() => setCartDrawerOpen(false)}
                        className="font-editorial text-base font-semibold text-[#2A181D] hover:text-[#B52B4B] line-clamp-1"
                      >
                        {item.product.name}
                      </Link>
                      <p className="text-[11px] text-[#6E4D55] mt-0.5">
                        Finish: {item.selectedFinish}
                      </p>
                      <p className="text-sm font-bold text-[#B52B4B] mt-1">
                        {formatPrice(item.product.priceINR * item.quantity, currency)}
                      </p>
                      <div className="flex items-center justify-between mt-2.5">
                        <div className="inline-flex items-center rounded-full border border-[#E6D5CF] bg-[#FBEAE3]/40">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.selectedFinish,
                                item.quantity - 1
                              )
                            }
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#2A181D] hover:text-[#B52B4B]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.selectedFinish,
                                item.quantity + 1
                              )
                            }
                            aria-label="Increase quantity"
                            className="p-1.5 text-[#2A181D] hover:text-[#B52B4B]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(item.productId, item.selectedFinish)
                          }
                          aria-label="Remove item"
                          className="p-1.5 text-[#7A5B63] hover:text-[#B52B4B]"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 bg-[#FBEAE3] border-t border-[#E6D5CF] space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#4A2E35] font-medium">Subtotal</span>
                  <span className="text-lg font-bold text-[#2A181D]">
                    {formatPrice(cartSubtotalINR, currency)}
                  </span>
                </div>
                <p className="text-[11px] text-[#6E4D55]">
                  Complimentary insured shipping on orders above{" "}
                  {formatPrice(settings.freeShippingThresholdINR, currency)} •{" "}
                  {settings.deliveryTimelineLabel} • Cash on Delivery ready.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={() => setCartDrawerOpen(false)}
                    className="text-center rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-white py-2.5 text-xs font-semibold transition"
                  >
                    View Full Bag
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={() => setCartDrawerOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white py-2.5 text-xs font-semibold transition"
                  >
                    Checkout
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* 5. Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setAuthModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-[#E6D5CF] shadow-2xl overflow-hidden">
            <div className="bg-[#FBEAE3] px-6 py-5 border-b border-[#E6D5CF] flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
                  Sona Jewellers Patron Club
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-[#2A181D] mt-1">
                  {user ? `Namaste, ${user.displayName}` : "Sign In to Sona Jewellers"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/70 text-[#2A181D]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {user ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#FBEAE3]/60 border border-[#E6D5CF] space-y-1.5">
                    <p className="text-sm font-semibold text-[#2A181D]">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-[#6E4D55]">{user.email}</p>
                    {user.phone && (
                      <p className="text-xs text-[#6E4D55]">Mobile: {user.phone}</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium border border-[#E6D5CF]">
                        Signed in via{" "}
                        {user.provider === "facebook"
                          ? "Facebook"
                          : user.provider === "google-onetap"
                            ? "Google One-Tap"
                            : "Google"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium border border-[#E6D5CF]">
                        <ShieldCheck className="w-3 h-3 text-[#B52B4B]" />
                        {user.isAdmin ? "Store Admin Account" : "Customer Account"}
                      </span>
                    </div>
                  </div>

                  <form
                    onSubmit={handleSaveProfilePhone}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="tel"
                      value={profilePhoneDraft ?? user.phone ?? ""}
                      onChange={(e) => setProfilePhoneDraft(e.target.value)}
                      placeholder="Mobile / WhatsApp Number"
                      className="flex-1 rounded-xl border border-[#E6D5CF] px-3 py-2 text-xs focus:outline-none focus:border-[#B52B4B]"
                    />
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-[#FBEAE3] px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                    >
                      {savingProfile ? "Saving..." : "Save No."}
                    </button>
                  </form>

                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/orders"
                      onClick={() => setAuthModalOpen(false)}
                      className="text-center rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] py-2.5 text-xs font-semibold text-[#2A181D]"
                    >
                      My Orders
                    </Link>
                    <Link
                      href="/wishlist"
                      onClick={() => setAuthModalOpen(false)}
                      className="text-center rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] py-2.5 text-xs font-semibold text-[#2A181D]"
                    >
                      Wishlist ({favorites.length})
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={logout}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white py-2.5 text-xs font-semibold transition"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-xs text-[#5D3D44] leading-relaxed">
                    Sign in to save your favourites, shopping bag, Cash on Delivery orders, and receive an exclusive welcome email from Sona Jewellers.
                  </p>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => handleGoogleSignIn()}
                      className="w-full flex items-center justify-center gap-3 rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] hover:bg-[#FBEAE3]/40 py-3 px-4 text-sm font-semibold text-[#2A181D] transition"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#FBEAE3] text-[#B52B4B] font-bold text-xs flex items-center justify-center">
                        G
                      </span>
                      Continue with Google
                    </button>

                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        const prompted = triggerGoogleOneTapPrompt();
                        if (!prompted) {
                          void handleGoogleSignIn();
                        }
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-full bg-[#FBEAE3]/70 border border-[#E6D5CF] hover:border-[#B52B4B] py-2.5 px-4 text-xs font-semibold text-[#B52B4B] transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Google One-Tap Instant Sign-In
                    </button>
                  </div>

                  {!isFirebaseReady && (
                    <form
                      onSubmit={(e) => handleDemoSubmit(e, "google")}
                      className="pt-3 border-t border-[#E6D5CF] space-y-2.5"
                    >
                      <p className="text-[11px] font-semibold text-[#B52B4B]">
                        Quick Customer Sign-In
                      </p>
                      <input
                        type="text"
                        value={demoName}
                        onChange={(e) => setDemoName(e.target.value)}
                        placeholder="Your Name"
                        className="w-full rounded-xl border border-[#E6D5CF] px-3 py-2 text-xs"
                      />
                      <input
                        type="email"
                        value={demoEmail}
                        onChange={(e) => setDemoEmail(e.target.value)}
                        placeholder="Your Email (for order updates & welcome note)"
                        className="w-full rounded-xl border border-[#E6D5CF] px-3 py-2 text-xs"
                      />
                      <input
                        type="tel"
                        value={demoPhone}
                        onChange={(e) => setDemoPhone(e.target.value)}
                        placeholder="Mobile Number"
                        className="w-full rounded-xl border border-[#E6D5CF] px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="w-full rounded-full bg-[#B52B4B] text-white py-2.5 text-xs font-semibold hover:bg-[#931F3B]"
                      >
                        Quick Google Sign-In
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. Visual Search Modal */}
      {visualSearchOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setVisualSearchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-[#E6D5CF] shadow-2xl overflow-hidden">
            <div className="bg-[#FBEAE3] px-6 py-4 border-b border-[#E6D5CF] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#B52B4B]" />
                <h3 className="font-editorial text-xl font-semibold text-[#2A181D]">
                  Visual Jewellery Finder
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVisualSearchOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <label className="block border-2 border-dashed border-[#E6D5CF] hover:border-[#B52B4B] rounded-2xl p-6 text-center cursor-pointer bg-[#FBEAE3]/25 transition">
                <Camera className="w-8 h-8 text-[#B52B4B] mx-auto mb-2" strokeWidth={1.35} />
                <p className="text-sm font-semibold text-[#2A181D]">
                  Upload or Snap Jewellery Inspiration
                </p>
                <p className="text-xs text-[#6E4D55] mt-1">
                  Match styles from your gallery
                </p>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleVisualFileUpload}
                  className="hidden"
                />
              </label>

              <div>
                <p className="text-xs font-semibold text-[#5D3D44] mb-2">
                  Or tap a category to match instantly:
                </p>
                <div className="flex flex-wrap gap-2">
                  {categories.slice(0, 9).map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => handleVisualTagSelect(cat.title)}
                      className="rounded-full bg-[#FBEAE3] hover:bg-[#B52B4B] hover:text-white text-[#2A181D] px-3.5 py-1.5 text-xs font-medium transition"
                    >
                      {cat.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. Book Video Call Modal */}
      {videoCallModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setVideoCallModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-[#E6D5CF] shadow-2xl overflow-hidden">
            <div className="bg-[#FBEAE3] px-6 py-4 border-b border-[#E6D5CF] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-[#B52B4B]" />
                <h3 className="font-editorial text-xl font-semibold text-[#2A181D]">
                  Book Live Video Styling Call
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVideoCallModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {vcSubmitted ? (
              <div className="p-6 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-[#1F7A4C] mx-auto" />
                <h4 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                  Appointment Reserved
                </h4>
                <p className="text-xs text-[#5D3D44] leading-relaxed">
                  Our jewellery specialist will connect with you on{" "}
                  <strong>{vcDate || "your preferred slot"}</strong> ({vcSlot}) to showcase{" "}
                  <strong>{resolvedVcCategory}</strong> live.
                </p>
                <button
                  type="button"
                  onClick={() => setVideoCallModalOpen(false)}
                  className="rounded-full bg-[#B52B4B] text-white px-6 py-2.5 text-xs font-semibold"
                >
                  Continue Browsing
                </button>
              </div>
            ) : (
              <form onSubmit={handleVideoCallSubmit} className="p-6 space-y-3">
                <p className="text-xs text-[#5D3D44]">
                  See the true sparkle, drape, and finish of your jewellery live on WhatsApp or Google Meet.
                </p>
                <input
                  type="text"
                  required
                  value={resolvedVcName}
                  onChange={(e) => setVcName(e.target.value)}
                  placeholder="Your Full Name"
                  className="w-full rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="tel"
                  required
                  value={resolvedVcPhone}
                  onChange={(e) => setVcPhone(e.target.value)}
                  placeholder="WhatsApp / Mobile Number"
                  className="w-full rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#B52B4B]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-[#7A5B63] absolute left-3 top-3" />
                    <input
                      type="date"
                      value={vcDate}
                      onChange={(e) => setVcDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E6D5CF] pl-8 pr-2.5 py-2 text-xs focus:outline-none focus:border-[#B52B4B]"
                    />
                  </div>
                  <select
                    value={vcSlot}
                    onChange={(e) => setVcSlot(e.target.value)}
                    className="w-full rounded-xl border border-[#E6D5CF] px-2.5 py-2 text-xs focus:outline-none focus:border-[#B52B4B]"
                  >
                    <option>11:00 AM - 12:00 PM IST</option>
                    <option>02:00 PM - 03:00 PM IST</option>
                    <option>05:30 PM - 06:30 PM IST</option>
                    <option>07:30 PM - 08:30 PM IST</option>
                  </select>
                </div>
                <select
                  value={resolvedVcCategory}
                  onChange={(e) => setVcCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#E6D5CF] px-3 py-2.5 text-xs focus:outline-none focus:border-[#B52B4B]"
                >
                  {categories.length === 0 ? (
                    <option value="">Loading categories...</option>
                  ) : (
                    categories.map((cat) => (
                      <option key={cat.id} value={cat.title}>
                        {cat.title}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="submit"
                  disabled={vcSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white py-3 text-xs font-semibold transition disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  {vcSubmitting ? "Booking..." : "Confirm Live Video Call"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}