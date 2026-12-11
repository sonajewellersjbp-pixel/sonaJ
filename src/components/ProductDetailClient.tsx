"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  CreditCard,
  Heart,
  Image as ImageIcon,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  // Star,
  Store,
  Truck,
} from "lucide-react";
import { Product, TrustBadgeIcon } from "@/types";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";
import { ProductCard } from "@/components/ProductCard";

const BADGE_ICON_MAP: Record<
  TrustBadgeIcon,
  React.ComponentType<{ className?: string }>
> = {
  store: Store,
  "credit-card": CreditCard,
  truck: Truck,
  "map-pin": MapPin,
  "shield-check": ShieldCheck,
  sparkles: Sparkles,
  clock: Clock,
  award: Award,
};

interface ProductDetailClientProps {
  productId: string;
  initialProduct: Product | null;
  relatedProducts: Product[];
}

export function ProductDetailClient({
  productId,
  initialProduct,
  relatedProducts,
}: ProductDetailClientProps) {
  const router = useRouter();

  const {
    products,
    settings,
    loadingProducts,
    currency,
    addToCart,
    toggleFavorite,
    isFavorite,
  } = useStore();
  const [activeImage, setActiveImage] = useState(0);
  const [selectedFinishOverride, setSelectedFinishOverride] = useState<
    string | null
  >(null);
  const [quantity, setQuantity] = useState(1);

  const product =
    products.find((p) => p.id === productId || p.slug === productId) ??
    initialProduct ??
    null;

  if (!product) {
    if (loadingProducts) {
      return (
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6E4D55]">
          Loading Sona Jewellers piece...
        </div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-semibold text-[#2A181D]">
          Jewellery Piece Not Found
        </h1>
        <p className="text-xs sm:text-sm text-[#6E4D55]">
          This piece may have been archived from our collection. Explore our latest festive creations.
        </p>
        <Link
          href="/#collection"
          className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] text-white px-6 py-3 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Collection
        </Link>
      </div>
    );
  }

  const selectedFinish =
    selectedFinishOverride ??
    product.metalFinishes[0] ??
    "22K Antique Gold";
  const resolvedRelated =
    products.length > 0
      ? products.filter((p) => p.id !== product.id).slice(0, 4)
      : relatedProducts;
  const fav = isFavorite(product.id);

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedFinish);
    router.push("/checkout");
  };

  const quickHighlights =
    settings.trustBadges.length > 0
      ? settings.trustBadges.slice(0, 3)
      : [
          {
            id: "cod",
            title: "COD Ready",
            desc: "",
            icon: "truck" as TrustBadgeIcon,
          },
          {
            id: "pin",
            title: "Live Pin Delivery",
            desc: "",
            icon: "map-pin" as TrustBadgeIcon,
          },
          {
            id: "timeline",
            title: settings.deliveryTimelineLabel,
            desc: "",
            icon: "clock" as TrustBadgeIcon,
          },
        ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <Link
        href="/#collection"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5D3D44] hover:text-[#B52B4B] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Jewellery Collection
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[#FBEAE3] p-1 border border-[#E6D5CF]">
              <span className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold bg-[#B52B4B] text-white">
                <ImageIcon className="w-3.5 h-3.5" />
                Photos ({product.images.length})
              </span>
            </div>

            <span className="text-xs text-[#6E4D55]">
              {product.inStock ? `In Stock (${product.stock} left)` : "Made to Order"}
            </span>
          </div>

          <div className="aspect-[4/4] sm:aspect-[5/4] rounded-3xl border border-[#E6D5CF] overflow-hidden bg-[#FBEAE3]/30 relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveImageUrl(product.images[activeImage] || product.images[0])}
              alt={`${product.name} - view ${activeImage + 1}`}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackApplied) {
                  img.dataset.fallbackApplied = "1";
                  img.src = FALLBACK_PRODUCT_IMAGE;
                }
              }}
              className="w-full h-full object-cover"
            />
            {product.discountPercent > 0 && (
              <span className="absolute top-4 left-4 rounded-full bg-[#B52B4B] text-white px-3 py-1 text-xs font-bold">
                Save {product.discountPercent}%
              </span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`aspect-square rounded-2xl overflow-hidden border-2 transition ${
                    activeImage === idx
                      ? "border-[#B52B4B] ring-2 ring-[#B52B4B]/20"
                      : "border-[#E6D5CF] opacity-80 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveImageUrl(img)}
                    alt={`${product.name} angle ${idx + 1}`}
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.dataset.fallbackApplied) {
                        target.dataset.fallbackApplied = "1";
                        target.src = FALLBACK_PRODUCT_IMAGE;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B52B4B]">
                {product.category}
              </span>
              {/* Product rating & reviews preserved for future release
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A181D]">
                <Star className="w-3.5 h-3.5 fill-[#C89B54] text-[#C89B54]" />
                {product.rating.toFixed(1)} ({product.reviewCount} reviews)
              </span>
              */}
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] leading-tight mt-2">
              {product.name}
            </h1>
            <p className="text-xs sm:text-sm text-[#6E4D55] mt-1.5">
              {product.shortTagline}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#FBEAE3] border border-[#E6D5CF] flex items-baseline justify-between">
            <div>
              <span className="text-2xl sm:text-3xl font-bold text-[#2A181D]">
                {formatPrice(product.priceINR, currency)}
              </span>
              {product.originalPriceINR > product.priceINR && (
                <span className="ml-2 text-sm text-[#7A5B63] line-through">
                  {formatPrice(product.originalPriceINR, currency)}
                </span>
              )}
              <p className="text-[11px] text-[#5D3D44] mt-0.5">
                Inclusive of all taxes • Free shipping above{" "}
                {formatPrice(settings.freeShippingThresholdINR, currency)}
              </p>
            </div>
            <span className="rounded-full bg-white border border-[#E6D5CF] px-3 py-1 text-[11px] font-semibold text-[#B52B4B]">
              COD Eligible
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4A2E35] mb-2">
              Select Plating / Finish
            </p>
            <div className="flex flex-wrap gap-2">
              {product.metalFinishes.map((fin) => (
                <button
                  key={fin}
                  type="button"
                  onClick={() => setSelectedFinishOverride(fin)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition ${
                    selectedFinish === fin
                      ? "bg-[#B52B4B] text-white border-[#B52B4B]"
                      : "bg-white text-[#2A181D] border-[#E6D5CF] hover:bg-[#FBEAE3]/50"
                  }`}
                >
                  {selectedFinish === fin && <Check className="w-3.5 h-3.5" />}
                  {fin}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center rounded-full border border-[#E6D5CF] bg-[#FBEAE3]/40 px-2 py-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-[#2A181D] hover:text-[#B52B4B]"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 text-sm font-bold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2 text-[#2A181D] hover:text-[#B52B4B]"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => addToCart(product, quantity, selectedFinish)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white py-3.5 px-6 text-sm font-semibold shadow-md transition"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Bag
              </button>

              <button
                type="button"
                onClick={() => toggleFavorite(product.id)}
                aria-label="Toggle wishlist"
                className={`p-3.5 rounded-full border transition ${
                  fav
                    ? "bg-[#B52B4B] text-white border-[#B52B4B]"
                    : "border-[#E6D5CF] text-[#2A181D] hover:bg-[#FBEAE3]"
                }`}
              >
                <Heart className={`w-5 h-5 ${fav ? "fill-current" : ""}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              className="w-full rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-[#FBEAE3] py-3 text-xs sm:text-sm font-semibold transition"
            >
              Order Now (Cash on Delivery &amp; Live Location Pin)
            </button>
          </div>

          <div className="space-y-4 pt-2 border-t border-[#E6D5CF]">
            <p className="text-xs sm:text-sm text-[#4A2E35] leading-relaxed">
              {product.description}
            </p>

            <div className="rounded-2xl border border-[#E6D5CF] divide-y divide-[#FBEAE3] text-xs">
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-[#6E4D55]">Craft Material</span>
                <span className="font-semibold text-right text-[#2A181D]">
                  {product.material}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-[#6E4D55]">Plating Finish</span>
                <span className="font-semibold text-right text-[#2A181D]">
                  {product.plating}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-[#6E4D55]">Weight</span>
                <span className="font-semibold text-right text-[#2A181D]">
                  {product.weightGrams} grams
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-[#6E4D55]">Dimensions</span>
                <span className="font-semibold text-right text-[#2A181D]">
                  {product.dimensions}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-4">
                <span className="text-[#6E4D55]">Occasion</span>
                <span className="font-semibold text-right text-[#2A181D]">
                  {product.occasion}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {quickHighlights.map((item) => {
                const Icon = BADGE_ICON_MAP[item.icon] || Truck;
                return (
                  <div
                    key={item.id || item.title}
                    className="rounded-xl bg-[#FBEAE3]/60 border border-[#E6D5CF] p-2.5 text-center"
                  >
                    <Icon className="w-4 h-4 text-[#B52B4B] mx-auto mb-1" />
                    <p className="text-[10px] font-semibold truncate">
                      {item.title}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#5D3D44]">
              <ShieldCheck className="w-4 h-4 text-[#B52B4B] shrink-0" />
              <span>
                Tarnish-resistant luxury finish • Delivered in Sona Jewellers keepsake velvet box.
              </span>
            </div>
          </div>
        </div>
      </div>

      {resolvedRelated.length > 0 && (
        <section className="mt-16 pt-10 border-t border-[#E6D5CF]">
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#2A181D] mb-6">
            Pair With Complementary Pieces
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
            {resolvedRelated.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
