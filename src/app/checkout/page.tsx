"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Home,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";
import {
  createOrderInFirestore,
  mergeSavedLocations,
  normalizeSavedLocation,
} from "@/lib/firebase";
import {
  DetectedAddressParts,
  OpenStreetMapPicker,
} from "@/components/OpenStreetMapPicker";
import { Order, OrderLocation, PaymentMethod, SavedLocation } from "@/types";

export default function CheckoutPage() {
  const {
    user,
    cart,
    settings,
    currency,
    promoCode,
    promoDiscountPercent,
    cartSubtotalINR,
    cartDiscountINR,
    clearCart,
    addLocalOrder,
    updateCustomerProfile,
    savedLocations,
    setAuthModalOpen,
    showToast,
  } = useStore();

  const [fullName, setFullName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [street, setStreet] = useState<string | null>(null);
  const [landmark, setLandmark] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [stateName, setStateName] = useState<string | null>(null);
  const [pincode, setPincode] = useState<string | null>(null);
  const [addressLabel, setAddressLabel] = useState<string>("Home");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [location, setLocation] = useState<OrderLocation | null>(null);
  const [addressEditVersion, setAddressEditVersion] = useState(0);
  const [syncingMapFromAddress, setSyncingMapFromAddress] = useState(false);
  const [mapSyncHint, setMapSyncHint] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);

  const resolvedFullName = fullName ?? user?.displayName ?? "";
  const resolvedPhone = phone ?? user?.phone ?? "";
  const resolvedStreet = street ?? user?.address?.street ?? "";
  const resolvedLandmark = landmark ?? user?.address?.landmark ?? "";
  const resolvedCity = city ?? user?.address?.city ?? "";
  const resolvedState = stateName ?? user?.address?.state ?? "";
  const resolvedPincode = pincode ?? user?.address?.pincode ?? "";
  const resolvedLocation =
    location ?? user?.lastLocation ?? savedLocations[0]?.location ?? null;

  const syncMapToTypedAddress = useCallback(
    async (
      addr: {
        street: string;
        landmark: string;
        city: string;
        state: string;
        pincode: string;
      },
      notifyOnFailure = false
    ) => {
      const cleanStreet = addr.street.trim();
      const cleanLandmark = addr.landmark.trim();
      const cleanCity = addr.city.trim();
      const cleanState = addr.state.trim();
      const cleanPin = addr.pincode.trim();

      const hasEnoughInfo =
        cleanPin.length >= 5 ||
        cleanCity.length >= 3 ||
        (cleanStreet.length >= 4 && cleanCity.length >= 2);
      if (!hasEnoughInfo) return;

      const candidates = Array.from(
        new Set(
          [
            [cleanStreet, cleanLandmark, cleanCity, cleanState, cleanPin, "India"]
              .filter(Boolean)
              .join(", "),
            [cleanStreet, cleanCity, cleanState, cleanPin, "India"]
              .filter(Boolean)
              .join(", "),
            [cleanCity, cleanState, cleanPin, "India"]
              .filter(Boolean)
              .join(", "),
            cleanPin.length >= 5 ? `${cleanPin}, India` : "",
          ].filter((q) => q.length >= 4)
        )
      );

      geocodeAbortRef.current?.abort();
      const controller = new AbortController();
      geocodeAbortRef.current = controller;
      setSyncingMapFromAddress(true);

      try {
        for (const queryStr of candidates) {
          if (controller.signal.aborted) return;
          let top:
            | {
                lat: number;
                lng: number;
                displayName: string;
                osmUrl: string;
              }
            | undefined;

          try {
            const res = await fetch(
              `/api/geocode?mode=search&q=${encodeURIComponent(queryStr)}&limit=1`,
              { signal: controller.signal }
            );
            if (res.ok) {
              const data = (await res.json()) as {
                results?: Array<{
                  lat: number;
                  lng: number;
                  displayName: string;
                  osmUrl: string;
                }>;
              };
              top = data?.results?.[0];
            }
          } catch (err) {
            if ((err as Error)?.name === "AbortError") throw err;
          }

          // Browser fallback if server proxy was throttled/empty
          if (!top) {
            try {
              const nomRes = await fetch(
                `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&accept-language=en&limit=1&q=${encodeURIComponent(queryStr)}`,
                { headers: { Accept: "application/json" }, signal: controller.signal }
              );
              if (nomRes.ok) {
                const rows = (await nomRes.json()) as Array<{
                  lat?: string;
                  lon?: string;
                  display_name?: string;
                }>;
                const row = rows?.[0];
                const lat = Number(row?.lat);
                const lng = Number(row?.lon);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                  top = {
                    lat,
                    lng,
                    displayName:
                      row?.display_name ||
                      `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
                    osmUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`,
                  };
                }
              }
            } catch (err) {
              if ((err as Error)?.name === "AbortError") throw err;
            }
          }

          if (top && Number.isFinite(top.lat) && Number.isFinite(top.lng)) {
            setMapSyncHint(`Map synced to address: ${top.displayName}`);
            setLocation({
              lat: top.lat,
              lng: top.lng,
              displayName: top.displayName,
              osmUrl: top.osmUrl,
            });
            return;
          }
        }
        if (notifyOnFailure) {
          showToast(
            "Could not pinpoint that exact text address — please search or click on the map below.",
            "info"
          );
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      } finally {
        if (!controller.signal.aborted) {
          setSyncingMapFromAddress(false);
        }
      }
    },
    [showToast]
  );

  // Sync map automatically when user edits address fields (never overwrites form fields)
  useEffect(() => {
    if (addressEditVersion === 0) return;
    const timer = setTimeout(() => {
      void syncMapToTypedAddress({
        street: resolvedStreet,
        landmark: resolvedLandmark,
        city: resolvedCity,
        state: resolvedState,
        pincode: resolvedPincode,
      });
    }, 850);
    return () => clearTimeout(timer);
  }, [
    addressEditVersion,
    resolvedStreet,
    resolvedLandmark,
    resolvedCity,
    resolvedState,
    resolvedPincode,
    syncMapToTypedAddress,
  ]);

  const handleSelectSavedLocation = useCallback((saved: SavedLocation) => {
    setMapSyncHint(undefined);
    setLocation(saved.location);
    setStreet(saved.street);
    setLandmark(saved.landmark);
    setCity(saved.city);
    setStateName(saved.state);
    setPincode(saved.pincode);
    if (saved.label && ["Home", "Work", "Other"].includes(saved.label)) {
      setAddressLabel(saved.label);
    }
    setAddressEditVersion(0);
  }, []);

  const handleMapAutofillToForm = useCallback((parts: DetectedAddressParts) => {
    setStreet(parts.street ?? "");
    setLandmark(parts.landmark ?? "");
    setCity(parts.city ?? "");
    setStateName(parts.state ?? "");
    setPincode(parts.pincode ?? "");
    setAddressEditVersion(0);
  }, []);

  const signedInEmail = (user?.email ?? "").trim();

  const discountedSubtotalINR = Math.max(0, cartSubtotalINR - cartDiscountINR);

  const delivery = useMemo(() => {
    const threshold = settings.freeShippingThresholdINR;
    const fee = settings.shippingFeeINR;
    const isFreeShipping = discountedSubtotalINR >= threshold;
    const shippingINR = isFreeShipping ? 0 : fee;
    return {
      isFreeShipping,
      shippingINR,
      totalINR: discountedSubtotalINR + shippingINR,
      remainingForFreeShippingINR: isFreeShipping
        ? 0
        : threshold - discountedSubtotalINR,
    };
  }, [
    discountedSubtotalINR,
    settings.freeShippingThresholdINR,
    settings.shippingFeeINR,
  ]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast("Your bag is empty", "error");
      return;
    }
    if (!user?.uid) {
      showToast(
        "Please sign in (or use Google One-Tap) so we can link your order to your Patron profile.",
        "info"
      );
      setAuthModalOpen(true);
      return;
    }
    if (!signedInEmail) {
      showToast(
        "Your signed-in account has no email. Please sign in with an email account to place the order.",
        "info"
      );
      setAuthModalOpen(true);
      return;
    }
    if (!resolvedLocation) {
      showToast(
        "Please pin your delivery location on the map before placing the order.",
        "info"
      );
      return;
    }

    setSubmitting(true);
    try {
      const addressPayload = {
        street: resolvedStreet.trim(),
        landmark: resolvedLandmark.trim(),
        city: resolvedCity.trim(),
        state: resolvedState.trim(),
        pincode: resolvedPincode.trim(),
      };

      const orderNumber = `SJ-${Math.floor(100000 + Math.random() * 900000)}`;
      const newSavedEntry = normalizeSavedLocation({
        id: `loc-${resolvedLocation.lat.toFixed(4)}-${resolvedLocation.lng.toFixed(4)}`,
        label:
          addressLabel.trim() ||
          addressPayload.street.split(",")[0]?.trim() ||
          addressPayload.city ||
          "Home",
        street: addressPayload.street,
        landmark: addressPayload.landmark,
        city: addressPayload.city,
        state: addressPayload.state,
        pincode: addressPayload.pincode,
        location: resolvedLocation,
        lastUsedAt: new Date().toISOString(),
        source: "order",
      });
      const nextSavedLocations = newSavedEntry
        ? mergeSavedLocations(savedLocations, [newSavedEntry])
        : savedLocations;

      await updateCustomerProfile({
        displayName: resolvedFullName.trim(),
        email: signedInEmail,
        phone: resolvedPhone.trim(),
        address: addressPayload,
        lastLocation: resolvedLocation,
        savedLocations: nextSavedLocations,
      });

      const orderPayload: Omit<Order, "id"> = {
        orderNumber,
        userId: user.uid,
        customerName: resolvedFullName.trim(),
        customerEmail: signedInEmail,
        customerPhone: resolvedPhone.trim(),
        items: cart,
        subtotalINR: cartSubtotalINR,
        discountINR: cartDiscountINR,
        promoCode: promoDiscountPercent > 0 ? promoCode : "",
        shippingINR: delivery.shippingINR,
        totalINR: delivery.totalINR,
        currency,
        paymentMethod,
        status: "pending",
        deliveryAddress: addressPayload,
        location: resolvedLocation,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      };

      const savedOrder = await createOrderInFirestore(orderPayload);
      addLocalOrder(savedOrder);

      fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          order: savedOrder,
          customer: {
            name: resolvedFullName.trim(),
            email: signedInEmail,
            phone: resolvedPhone.trim(),
          },
        }),
      }).catch(() => {});

      clearCart();
      setPlacedOrder(savedOrder);
      showToast(`Order ${savedOrder.orderNumber} placed! Awaiting atelier acceptance.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-3xl border border-[#E6D5CF] bg-white overflow-hidden shadow-sm">
          <div className="bg-[#FBEAE3] p-8 text-center border-b border-[#E6D5CF]">
            <CheckCircle2 className="w-14 h-14 text-[#1F7A4C] mx-auto mb-3" />
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
              Order Placed • Awaiting Acceptance
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
              Thank You, {placedOrder.customerName || resolvedFullName}
            </h1>
            <p className="text-xs sm:text-sm text-[#5D3D44] mt-2">
              Order Reference: <strong>{placedOrder.orderNumber}</strong> • Payment:{" "}
              <strong>Cash on Delivery</strong>
            </p>
            <p className="text-[11px] text-[#6E4D55] mt-1.5">
              Order updates will be emailed to <strong>{placedOrder.customerEmail}</strong>
            </p>
            <p className="text-[11px] text-[#6E4D55] mt-1.5">
              Expected Delivery: <strong>{settings.deliveryTimelineLabel}</strong>
            </p>
            <p className="text-[11px] text-[#6E4D55] mt-1.5">
              You can cancel this COD order from My Orders anytime before our admin accepts it.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-5 text-xs sm:text-sm">
            <div className="rounded-2xl bg-[#FBEAE3]/50 border border-[#E6D5CF] p-4 space-y-1.5">
              <p className="font-semibold text-[#2A181D]">
                Pinned Delivery Location
              </p>
              <p className="text-[#5D3D44]">
                {placedOrder.deliveryAddress.street}, {placedOrder.deliveryAddress.city},{" "}
                {placedOrder.deliveryAddress.state} - {placedOrder.deliveryAddress.pincode}
              </p>
              {placedOrder.location && (
                <a
                  href={placedOrder.location.osmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#B52B4B] hover:underline pt-1"
                >
                  <MapPin className="w-4 h-4" />
                  Open Shared Location ({placedOrder.location.lat.toFixed(4)},{" "}
                  {placedOrder.location.lng.toFixed(4)})
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/orders"
                className="rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-6 py-3 text-xs font-semibold"
              >
                View My Orders
              </Link>
              <Link
                href="/"
                className="rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] px-6 py-3 text-xs font-semibold text-[#2A181D]"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E6D5CF]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
            Insured Bridal Checkout
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
            Delivery, Map Pin &amp; Payment
          </h1>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-full bg-[#FBEAE3] border border-[#B52B4B]/40 text-[#B52B4B] px-4 py-2 text-xs font-semibold"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="rounded-3xl bg-[#FBEAE3]/45 border border-[#E6D5CF] py-16 px-6 text-center mt-8">
          <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
            Your shopping bag is empty
          </h2>
          <p className="text-xs text-[#6E4D55] mt-1 mb-5">
            Select your favourite jewellery pieces before checking out.
          </p>
          <Link
            href="/#collection"
            className="rounded-full bg-[#B52B4B] text-white px-6 py-3 text-xs font-semibold"
          >
            Explore Jewellery
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8"
        >
          {/* Left: Address + OpenStreetMap + Payment Method */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-[#E6D5CF] p-5 sm:p-6 bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                  1. Customer &amp; Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void syncMapToTypedAddress(
                      {
                        street: resolvedStreet,
                        landmark: resolvedLandmark,
                        city: resolvedCity,
                        state: resolvedState,
                        pincode: resolvedPincode,
                      },
                      true
                    )
                  }
                  disabled={syncingMapFromAddress}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] bg-[#FBEAE3]/40 px-3 py-1 text-[11px] font-semibold text-[#B52B4B] transition disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${syncingMapFromAddress ? "animate-spin" : ""}`}
                  />
                  {syncingMapFromAddress ? "Syncing Map..." : "Update Map Pin"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E4D55]">
                  Save location as:
                </span>
                {(["Home", "Work", "Other"] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setAddressLabel(tag)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold border transition ${
                      addressLabel === tag
                        ? "bg-[#B52B4B] text-white border-[#B52B4B]"
                        : "bg-white text-[#5D3D44] border-[#E6D5CF] hover:border-[#B52B4B]"
                    }`}
                  >
                    {tag === "Home" && <Home className="w-3 h-3" />}
                    {tag}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  required
                  value={resolvedFullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="tel"
                  required
                  value={resolvedPhone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile / WhatsApp Number *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />

                {/* Email — locked to signed-in account */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E4D55] mb-1">
                    Order Email (linked to your account)
                  </label>
                  <div className="flex items-center gap-2 rounded-xl border border-[#E6D5CF] bg-[#FBEAE3]/40 px-3.5 py-2.5 text-xs sm:text-sm text-[#2A181D]">
                    <Lock className="w-3.5 h-3.5 text-[#B52B4B] shrink-0" />
                    <span className="truncate font-medium">
                      {signedInEmail || "Sign in to load your email"}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#8A6A72] mt-1">
                    Order updates &amp; status emails will be sent to this signed-in address. It cannot be changed here.
                  </p>
                </div>

                <input
                  type="text"
                  required
                  value={resolvedStreet}
                  onChange={(e) => {
                    setStreet(e.target.value);
                    setAddressEditVersion((v) => v + 1);
                  }}
                  placeholder="House / Flat No., Building, Street *"
                  className="sm:col-span-2 rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  value={resolvedLandmark}
                  onChange={(e) => {
                    setLandmark(e.target.value);
                    setAddressEditVersion((v) => v + 1);
                  }}
                  placeholder="Nearby Landmark (Optional)"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  required
                  value={resolvedCity}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setAddressEditVersion((v) => v + 1);
                  }}
                  placeholder="City *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  required
                  value={resolvedState}
                  onChange={(e) => {
                    setStateName(e.target.value);
                    setAddressEditVersion((v) => v + 1);
                  }}
                  placeholder="State *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  required
                  value={resolvedPincode}
                  onChange={(e) => {
                    setPincode(e.target.value);
                    setAddressEditVersion((v) => v + 1);
                  }}
                  placeholder="PIN Code *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
              </div>
              <p className="text-[11px] text-[#6E4D55]">
                Your address form and map pin stay in 2-way sync: typing an address updates the map, and clicking, dragging, or searching on the map updates the form.
              </p>
            </div>

            {/* 2. OpenStreetMap Location Sharing */}
            <OpenStreetMapPicker
              value={resolvedLocation}
              onChange={(loc) => {
                setMapSyncHint(undefined);
                setLocation(loc);
              }}
              onAddressAutofill={handleMapAutofillToForm}
              savedLocations={savedLocations}
              onSelectSavedLocation={handleSelectSavedLocation}
              externalSyncHint={mapSyncHint}
            />

            {/* 3. Payment Method — Cash on Delivery */}
            <div className="rounded-2xl border border-[#E6D5CF] p-5 sm:p-6 bg-white space-y-3.5">
              <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                3. Select Payment Method
              </h2>

              <label className="flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition bg-[#FBEAE3] border-[#B52B4B]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "COD"}
                  onChange={() => setPaymentMethod("COD")}
                  className="mt-1 accent-[#B52B4B]"
                />
                <Truck className="w-5 h-5 text-[#B52B4B] shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#2A181D]">
                      Cash on Delivery (COD)
                    </span>
                    <span className="rounded-full bg-[#B52B4B] text-white px-2.5 py-0.5 text-[10px] font-bold">
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-[#5D3D44] mt-0.5">
                    Pay in cash or scan UPI QR right at your doorstep after inspecting the sealed Sona Jewellers parcel.
                  </p>
                </div>
              </label>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Special gift note or delivery instructions (optional)"
                className="w-full rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#B52B4B]"
              />
            </div>
          </div>

          {/* Right: Summary & Place Order */}
          <aside className="lg:col-span-5">
            <div className="rounded-3xl bg-[#FBEAE3] border border-[#E6D5CF] p-6 space-y-4 sticky top-24">
              <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                Review Your Order
              </h2>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.selectedFinish}`}
                    className="flex items-center gap-3 bg-white rounded-2xl p-2.5 border border-[#E6D5CF]"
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
                      className="w-14 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#2A181D] truncate">
                        {item.product.name}
                      </p>
                      <p className="text-[11px] text-[#6E4D55]">
                        {item.selectedFinish} &times; {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#2A181D] shrink-0">
                      {formatPrice(item.product.priceINR * item.quantity, currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs text-[#4A2E35] pt-3 border-t border-[#E6D5CF]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold">
                    {formatPrice(cartSubtotalINR, currency)}
                  </span>
                </div>
                {promoDiscountPercent > 0 && (
                  <div className="flex justify-between text-[#1F7A4C] font-semibold">
                    <span>Promo ({promoCode})</span>
                    <span>-{formatPrice(cartDiscountINR, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span
                    className={`font-semibold ${
                      delivery.isFreeShipping ? "text-[#1F7A4C]" : "text-[#2A181D]"
                    }`}
                  >
                    {delivery.isFreeShipping
                      ? "FREE"
                      : formatPrice(delivery.shippingINR, currency)}
                  </span>
                </div>
                {!delivery.isFreeShipping && (
                  <p className="rounded-xl bg-white border border-[#E6D5CF] px-3 py-2 text-[11px] text-[#5D3D44] flex items-start gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#B52B4B] shrink-0 mt-0.5" />
                    Add {formatPrice(delivery.remainingForFreeShippingINR, currency)} more to unlock FREE Pan-India delivery.
                  </p>
                )}
                <div className="flex justify-between">
                  <span>Delivery Timeline</span>
                  <span className="font-semibold">
                    {settings.deliveryTimelineLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Map Pin</span>
                  <span className="font-semibold">
                    {resolvedLocation ? "Pinned ✓" : "Required above"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Order Email</span>
                  <span className="font-semibold truncate max-w-[160px] text-right">
                    {signedInEmail || "Sign in first"}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#2A181D] pt-2 border-t border-[#E6D5CF]">
                  <span>Total (Pay on Delivery)</span>
                  <span className="text-[#B52B4B]">
                    {formatPrice(delivery.totalINR, currency)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white py-3.5 text-sm font-semibold shadow-lg transition disabled:opacity-60"
              >
                {submitting
                  ? "Confirming Your Order..."
                  : "Place Cash on Delivery Order"}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#5D3D44]">
                <ShieldCheck className="w-4 h-4 text-[#B52B4B]" />
                100% Secure Checkout • {settings.deliveryTimelineLabel}
              </p>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
