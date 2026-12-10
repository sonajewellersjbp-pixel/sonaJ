"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";

export default function CartPage() {
  const {
    cart,
    settings,
    currency,
    promoCode,
    promoDiscountPercent,
    applyPromoCode,
    clearPromoCode,
    cartSubtotalINR,
    cartDiscountINR,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  const [promoInput, setPromoInput] = useState(promoCode);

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
  }, [discountedSubtotalINR, settings.freeShippingThresholdINR, settings.shippingFeeINR]);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    applyPromoCode(promoInput);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6D5CF]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
            {settings.brandName} {settings.brandSubtitle}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
            Your Trousseau Bag
          </h1>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-[#7A5B63] hover:text-[#B52B4B]"
          >
            Clear Bag
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="rounded-3xl bg-[#FBEAE3]/45 border border-[#E6D5CF] py-16 px-6 text-center mt-8">
          <ShoppingBag
            className="w-12 h-12 text-[#B52B4B]/45 mx-auto mb-3"
            strokeWidth={1.25}
          />
          <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
            Your bag is currently empty
          </h2>
          <p className="text-xs sm:text-sm text-[#6E4D55] mt-1 mb-6">
            Add bridal Kundan sets, Polki chokers, or Meenakari jhumkas to proceed to Cash on Delivery checkout.
          </p>
          <Link
            href="/#collection"
            className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-7 py-3 text-xs font-semibold"
          >
            Explore Collection
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8">
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.selectedFinish}`}
                className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border border-[#E6D5CF] bg-white"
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
                  className="w-full sm:w-28 h-44 sm:h-32 rounded-xl object-cover border border-[#E6D5CF]"
                />
                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/products/${item.product.id}`}
                        className="font-editorial text-xl font-semibold text-[#2A181D] hover:text-[#B52B4B]"
                      >
                        {item.product.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.productId, item.selectedFinish)
                        }
                        aria-label="Remove item"
                        className="p-1.5 text-[#7A5B63] hover:text-[#B52B4B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#6E4D55] mt-1">
                      Finish: {item.selectedFinish} • {item.product.category}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4">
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
                        className="p-2 text-[#2A181D] hover:text-[#B52B4B]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold">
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
                        className="p-2 text-[#2A181D] hover:text-[#B52B4B]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-lg font-bold text-[#2A181D]">
                      {formatPrice(item.product.priceINR * item.quantity, currency)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-3xl bg-[#FBEAE3] border border-[#E6D5CF] p-6 space-y-4 sticky top-24">
              <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
                Order Summary
              </h2>

              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code (try SONA10)"
                  className="flex-1 rounded-full border border-[#E6D5CF] bg-white px-4 py-2 text-xs focus:outline-none focus:border-[#B52B4B]"
                />
                {promoDiscountPercent > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearPromoCode();
                      setPromoInput("");
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <X className="w-3.5 h-3.5" />
                    Clear
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-white px-4 py-2 text-xs font-semibold"
                  >
                    Apply
                  </button>
                )}
              </form>

              <div className="space-y-2 text-xs text-[#4A2E35] pt-2 border-t border-[#E6D5CF]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold">
                    {formatPrice(cartSubtotalINR, currency)}
                  </span>
                </div>
                {promoDiscountPercent > 0 && (
                  <div className="flex justify-between text-[#1F7A4C] font-semibold">
                    <span>Bridal Privilege ({promoCode})</span>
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
                <div className="flex justify-between text-base font-bold text-[#2A181D] pt-2 border-t border-[#E6D5CF]">
                  <span>Total Payable</span>
                  <span>{formatPrice(delivery.totalINR, currency)}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white py-3.5 text-xs sm:text-sm font-semibold shadow-md transition"
              >
                Proceed to Checkout (COD + Map)
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
