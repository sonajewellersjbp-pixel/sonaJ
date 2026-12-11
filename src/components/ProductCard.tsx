"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
// import { Box, Star } from "lucide-react";
import { Product } from "@/types";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { currency, addToCart, toggleFavorite, isFavorite } = useStore();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const fav = isFavorite(product.id);
  const currentImgSrc = resolveImageUrl(
    product.images[activeImageIdx] || product.images[0]
  );

  return (
    <article className="group rounded-2xl border border-[#E6D5CF] bg-white overflow-hidden flex flex-col transition-all duration-300 hover:shadow-[0_14px_34px_rgba(181,43,75,0.10)]">
      {/* Multi-Image Frame with Shimmer Backdrop */}
      <div className="relative aspect-[3/4] overflow-hidden sona-shimmer">
        <Link href={`/products/${product.id}`} className="block w-full h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentImgSrc}
            alt={product.name}
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.fallbackApplied) {
                img.dataset.fallbackApplied = "1";
                img.src = FALLBACK_PRODUCT_IMAGE;
              }
            }}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {product.discountPercent > 0 && (
            <span className="rounded-full bg-[#B52B4B] text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wide">
              {product.discountPercent}% OFF
            </span>
          )}
          {/* 3D View badge preserved for future release
          {product.has3DView && (
            <Link
              href={`/products/${product.id}?view=3d`}
              className="inline-flex items-center gap-1 rounded-full bg-white/90 backdrop-blur border border-[#E6D5CF] px-2.5 py-0.5 text-[10px] font-semibold text-[#2A181D] hover:bg-[#FBEAE3]"
            >
              <Box className="w-3 h-3 text-[#B52B4B]" strokeWidth={1.6} />
              3D View
            </Link>
          )}
          */}
        </div>

        {/* Wishlist Heart Toggle */}
        <button
          type="button"
          onClick={() => toggleFavorite(product.id)}
          aria-label={fav ? "Remove from favorites" : "Save to favorites"}
          className={`absolute top-3 right-3 p-2 rounded-full border transition shadow-sm ${
            fav
              ? "bg-[#B52B4B] text-white border-[#B52B4B]"
              : "bg-white/90 text-[#2A181D] border-[#E6D5CF] hover:text-[#B52B4B]"
          }`}
        >
          <Heart
            className={`w-4 h-4 ${fav ? "fill-current" : ""}`}
            strokeWidth={1.5}
          />
        </button>

        {/* Multi-image Quick Dots */}
        {product.images.length > 1 && (
          <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5">
            {product.images.map((img, idx) => (
              <button
                key={`${product.id}-dot-${idx}`}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                aria-label={`View angle ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  activeImageIdx === idx
                    ? "w-5 bg-[#B52B4B]"
                    : "w-1.5 bg-white/80 hover:bg-white"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Editorial Body */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between bg-white">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#7A5B63]">
            <span className="uppercase tracking-wider font-medium truncate">
              {product.category}
            </span>
            {/* Product rating preserved for future release
            <span className="inline-flex items-center gap-0.5 text-[#2A181D] font-semibold shrink-0">
              <Star className="w-3 h-3 fill-[#C89B54] text-[#C89B54]" />
              {product.rating.toFixed(1)}
            </span>
            */}
          </div>

          <Link
            href={`/products/${product.id}`}
            className="block font-editorial text-lg sm:text-xl font-semibold text-[#2A181D] hover:text-[#B52B4B] leading-snug mt-1 line-clamp-2"
          >
            {product.name}
          </Link>

          <p className="text-[11px] text-[#6E4D55] mt-1 line-clamp-1">
            {product.shortTagline}
          </p>
        </div>

        <div className="mt-3 pt-3 border-t border-[#FBEAE3] flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-base sm:text-lg font-bold text-[#2A181D] leading-tight">
              {formatPrice(product.priceINR, currency)}
            </span>
            {product.originalPriceINR > product.priceINR && (
              <span className="text-xs text-[#8A6A72] line-through leading-tight mt-0.5">
                {formatPrice(product.originalPriceINR, currency)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => addToCart(product)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-3.5 py-2 text-xs font-semibold transition shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-[#E6D5CF] bg-white overflow-hidden flex flex-col"
    >
      <div className="aspect-[3/4] w-full sona-shimmer" />
      <div className="p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="h-3 w-20 rounded-full sona-shimmer" />
          <div className="h-3 w-10 rounded-full sona-shimmer" />
        </div>
        <div className="h-4 w-4/5 rounded-full sona-shimmer" />
        <div className="h-3 w-3/5 rounded-full sona-shimmer" />
        <div className="pt-2 border-t border-[#FBEAE3] flex items-center justify-between gap-2">
          <div className="h-5 w-16 rounded-full sona-shimmer" />
          <div className="h-8 w-16 rounded-full sona-shimmer" />
        </div>
      </div>
    </div>
  );
}
