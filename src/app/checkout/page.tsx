"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  MapPin,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";
import { createOrderInFirestore } from "@/lib/firebase";
import { OpenStreetMapPicker } from "@/components/OpenStreetMapPicker";
import { Order, OrderLocation, PaymentMethod } from "@/types";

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
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [location, setLocation] = useState<OrderLocation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const resolvedFullName = fullName ?? user?.displayName ?? "";
  const resolvedPhone = phone ?? user?.phone ?? "";
  const resolvedStreet = street ?? user?.address?.street ?? "";
  const resolvedLandmark = landmark ?? user?.address?.landmark ?? "";
  const resolvedCity = city ?? user?.address?.city ?? "";
  const resolvedState = stateName ?? user?.address?.state ?? "";
  const resolvedPincode = pincode ?? user?.address?.pincode ?? "";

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
    if (!location) {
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

      await updateCustomerProfile({
        displayName: resolvedFullName.trim(),
        email: signedInEmail,
        phone: resolvedPhone.trim(),
        address: addressPayload,
      });

      const orderNumber = `SJ-${Math.floor(100000 + Math.random() * 900000)}`;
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
        location,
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
              <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                1. Customer &amp; Delivery Address
              </h2>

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
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="House / Flat No., Building, Street *"
                  className="sm:col-span-2 rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  value={resolvedLandmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Nearby Landmark (Optional)"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  required
                  value={resolvedCity}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  required
                  value={resolvedState}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
                <input
                  type="text"
                  required
                  value={resolvedPincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="PIN Code *"
                  className="rounded-xl border border-[#E6D5CF] px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#B52B4B]"
                />
              </div>
            </div>

            {/* 2. OpenStreetMap Location Sharing */}
            <OpenStreetMapPicker
              value={location}
              onChange={(loc) => setLocation(loc)}
              onAddressAutofill={(parts) => {
                if (parts.street && !resolvedStreet) setStreet(parts.street);
                if (parts.city) setCity(parts.city);
                if (parts.state) setStateName(parts.state);
                if (parts.pincode) setPincode(parts.pincode);
              }}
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
                    {location ? "Pinned ✓" : "Required above"}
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
