"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  MapPin,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  Video,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import {
  CATEGORY_LEGACY_ALIASES,
  getCatalogPageFromList,
} from "@/lib/catalog";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";
import { ProductCard, ProductCardSkeleton } from "@/components/ProductCard";
import { TrustBadgeIcon } from "@/types";

const BADGE_ICON_MAP: Record<TrustBadgeIcon, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  store: Store,
  "credit-card": CreditCard,
  truck: Truck,
  "map-pin": MapPin,
  "shield-check": ShieldCheck,
  sparkles: Sparkles,
  clock: Clock,
  award: Award,
};

const FALLBACK_HERO_IMAGE = "/images/hero-bridal.jpg";
const PRODUCTS_PAGE_SIZE = 20;

export default function HomePage() {
  const {
    products,
    categories,
    settings,
    loadingProducts,
    loadingCategories,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    setVideoCallModalOpen,
  } = useStore();

  const [sortBy, setSortBy] = useState<
    "featured" | "price-asc" | "price-desc" // | "rating"
  >("featured");

  const [catalogPage, setCatalogPage] = useState(0);
  const filterKey = `${selectedCategory}::${searchQuery}::${sortBy}`;
  const [pagination, setPagination] = useState({
    filterKey,
    count: PRODUCTS_PAGE_SIZE,
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (loadMoreTimerRef.current) clearTimeout(loadMoreTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCatalogPage((p) => p + 1);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const catalogPageData = useMemo(
    () => getCatalogPageFromList(categories, catalogPage, 4),
    [categories, catalogPage]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const aliasSlugs = CATEGORY_LEGACY_ALIASES[selectedCategory] || [];
    const list = products.filter((item) => {
      const catMatch =
        selectedCategory === "all" ||
        item.categorySlug === selectedCategory ||
        aliasSlugs.includes(item.categorySlug);
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.shortTagline.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => a.priceINR - b.priceINR);
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => b.priceINR - a.priceINR);
    }
    // if (sortBy === "rating") {
    //   return [...list].sort((a, b) => b.rating - a.rating);
    // }
    return list;
  }, [products, searchQuery, selectedCategory, sortBy]);

  const handleCatalogSelect = (slug: string) => {
    setSelectedCategory(slug);
    document
      .getElementById("collection")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const visibleCount =
    pagination.filterKey === filterKey
      ? pagination.count
      : PRODUCTS_PAGE_SIZE;
  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );
  const hasMoreProducts = visibleCount < filteredProducts.length;
  const remainingCount = Math.max(0, filteredProducts.length - visibleCount);

  const handleLoadMore = () => {
    if (loadingMore) return;
    setLoadingMore(true);
    if (loadMoreTimerRef.current) clearTimeout(loadMoreTimerRef.current);
    loadMoreTimerRef.current = setTimeout(() => {
      setPagination((prev) => ({
        filterKey,
        count:
          (prev.filterKey === filterKey ? prev.count : PRODUCTS_PAGE_SIZE) +
          PRODUCTS_PAGE_SIZE,
      }));
      setLoadingMore(false);
    }, 240);
  };

  const heroImgSrc = resolveImageUrl(settings.heroImage || FALLBACK_HERO_IMAGE);

  return (
    <div className="bg-white">
      {/* 1. Hero Banner */}
      <section className="relative w-full overflow-hidden border-b border-[#E6D5CF] bg-[#2A181D]">
        <div className="relative min-h-[480px] sm:min-h-[560px] lg:min-h-[620px] w-full flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroImgSrc}
            alt={settings.heroTitle || "Sona Jewellers Collection"}
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.fallbackApplied) {
                img.dataset.fallbackApplied = "1";
                img.src = FALLBACK_HERO_IMAGE;
              }
            }}
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#2A181D]/88 via-[#2A181D]/50 to-transparent sm:from-[#FBEAE3]/96 sm:via-[#FBEAE3]/80 sm:to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/20 sm:from-[#FBEAE3]/40 to-transparent" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 w-full py-12 sm:py-16">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBEAE3]/95 backdrop-blur-sm border border-[#E6D5CF] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B52B4B] shadow-sm">
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                {settings.heroBadge}
              </span>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[62px] font-semibold text-white sm:text-[#2A181D] leading-[1.06] mt-4 tracking-[-0.01em]">
                {settings.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-white/90 sm:text-[#4A2E35] mt-4 leading-relaxed max-w-md">
                {settings.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-7">
                <a
                  href="#collection"
                  className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] hover:-translate-y-0.5 text-white px-7 py-3.5 text-xs sm:text-sm font-semibold tracking-wide shadow-[0_10px_25px_rgba(181,43,75,0.32)] transition-all"
                >
                  {settings.heroPrimaryCta}
                  <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                </a>
                <a
                  href="#catalog"
                  className="inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-[#FBEAE3] hover:-translate-y-0.5 text-[#2A181D] border border-[#E6D5CF] px-6 py-3.5 text-xs sm:text-sm font-semibold shadow-sm transition-all"
                >
                  {settings.heroSecondaryCta}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trust-Badge Strip */}
      {settings.trustBadges.length > 0 && (
        <section
          aria-label="Trust Promises"
          className="max-w-7xl mx-auto px-4 sm:px-6 pt-7 pb-4"
        >
          <div className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar pb-2 snap-x">
            {settings.trustBadges.map((badge) => {
              const Icon = BADGE_ICON_MAP[badge.icon] || Truck;
              return (
                <div
                  key={badge.id || badge.title}
                  className="snap-start shrink-0 w-[235px] sm:w-[250px] lg:flex-1 rounded-2xl bg-gradient-to-br from-[#FBEAE3] to-[#FFF9F6] border border-[#E6D5CF] px-4 py-3.5 flex items-start gap-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#B52B4B]/45 hover:shadow-[0_10px_24px_rgba(181,43,75,0.08)]"
                >
                  <div className="w-9 h-9 rounded-full bg-white border border-[#E6D5CF] shadow-xs flex items-center justify-center shrink-0 text-[#B52B4B]">
                    <Icon className="w-4 h-4" strokeWidth={1.6} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#2A181D]">
                      {badge.title}
                    </p>
                    <p className="text-[11px] text-[#5D3D44] leading-snug mt-0.5">
                      {badge.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Shop by Catalog — 4 featured collections rotating */}
      <section
        id="catalog"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14"
      >
        <div className="text-center mb-7 sm:mb-9">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.26em] text-[#B52B4B]">
            <span className="w-6 h-px bg-[#B52B4B]/40" />
            Curated Categories
            <span className="w-6 h-px bg-[#B52B4B]/40" />
          </div>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1.5">
            Shop by Catalog
          </h2>
          <p className="text-xs sm:text-sm text-[#6E4D55] mt-1.5">
            Explore our signature jewellery collections curated for weddings &amp; festive grace
          </p>
        </div>

        {loadingCategories ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`cat-skel-${idx}`}
                aria-hidden="true"
                className="rounded-2xl border border-[#E6D5CF] overflow-hidden bg-white"
              >
                <div className="aspect-[4/3] sm:aspect-square sona-shimmer" />
                <div className="bg-[#FBEAE3]/70 px-3.5 sm:px-4 py-3 border-t border-[#E6D5CF] space-y-2">
                  <div className="h-4 w-3/4 rounded-full sona-shimmer" />
                  <div className="h-3 w-1/2 rounded-full sona-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-2xl bg-[#FBEAE3]/40 border border-[#E6D5CF] py-12 px-6 text-center">
            <p className="text-sm text-[#6E4D55]">
              Preparing our curated jewellery collections...
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {catalogPageData.items.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCatalogSelect(cat.slug)}
                  className={`group text-left rounded-2xl border overflow-hidden bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(181,43,75,0.14)] ${
                    selectedCategory === cat.slug
                      ? "border-[#B52B4B] ring-2 ring-[#B52B4B]/20"
                      : "border-[#E6D5CF]"
                  }`}
                >
                  <div className="relative aspect-[4/3] sm:aspect-square overflow-hidden sona-shimmer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveImageUrl(cat.image)}
                      alt={cat.title}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = "1";
                          img.src = FALLBACK_PRODUCT_IMAGE;
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#B52B4B] opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-sm">
                      Explore <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="bg-gradient-to-b from-[#FBEAE3] to-[#FFF7F3] px-3.5 sm:px-4 py-3 border-t border-[#E6D5CF]">
                    <h3 className="font-editorial text-sm sm:text-base lg:text-lg font-semibold text-[#2A181D] group-hover:text-[#B52B4B] transition truncate">
                      {cat.title}
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-[#6E4D55] truncate mt-0.5">
                      {cat.itemCountLabel}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {catalogPageData.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setCatalogPage((p) => p - 1)}
                  aria-label="Previous 4 categories"
                  className="p-2 rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] hover:bg-[#FBEAE3]/50 transition"
                >
                  <ChevronLeft className="w-4 h-4 text-[#B52B4B]" />
                </button>

                <div className="flex items-center gap-1.5">
                  {Array.from({ length: catalogPageData.totalPages }).map(
                    (_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCatalogPage(idx)}
                        aria-label={`Go to category page ${idx + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          idx === catalogPageData.page
                            ? "w-6 bg-[#B52B4B]"
                            : "w-2 bg-[#E6D5CF] hover:bg-[#B52B4B]/50"
                        }`}
                      />
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setCatalogPage((p) => p + 1)}
                  aria-label="Next 4 categories"
                  className="p-2 rounded-full border border-[#E6D5CF] hover:border-[#B52B4B] hover:bg-[#FBEAE3]/50 transition"
                >
                  <ChevronRight className="w-4 h-4 text-[#B52B4B]" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. Product Collection */}
      <section
        id="collection"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6D5CF]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#B52B4B]">
              Sona Signature Showcase
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
              Festive Adornments
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FBEAE3] border border-[#B52B4B]/40 px-3 py-1.5 text-xs font-semibold text-[#B52B4B]"
              >
                Search: &ldquo;{searchQuery}&rdquo;
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | "featured"
                    | "price-asc"
                    | "price-desc"
                    // | "rating"
                )
              }
              aria-label="Sort jewellery pieces"
              className="rounded-full border border-[#E6D5CF] bg-white px-4 py-2 text-xs font-medium text-[#2A181D] focus:outline-none focus:border-[#B52B4B]"
            >
              <option value="featured">Sort: Featured Edit</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              {/* <option value="rating">Highest Rated</option> */}
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-4">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition border ${
              selectedCategory === "all"
                ? "bg-[#B52B4B] text-white border-[#B52B4B]"
                : "bg-[#FBEAE3]/60 text-[#4A2E35] border-[#E6D5CF] hover:border-[#B52B4B]"
            }`}
          >
            All Jewellery ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition border ${
                selectedCategory === cat.slug
                  ? "bg-[#B52B4B] text-white border-[#B52B4B]"
                  : "bg-white text-[#4A2E35] border-[#E6D5CF] hover:bg-[#FBEAE3]/50"
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>

        {loadingProducts ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6 mt-2">
            {Array.from({ length: 8 }).map((_, idx) => (
              <ProductCardSkeleton key={`prod-skel-${idx}`} />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-3xl bg-[#FBEAE3]/45 border border-[#E6D5CF] py-16 px-6 text-center my-6">
            <p className="font-editorial text-2xl font-semibold text-[#2A181D]">
              No matching pieces found
            </p>
            <p className="text-xs text-[#6E4D55] mt-1 mb-4">
              Try clearing your search or exploring all Sona Jewellers
              collections.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="rounded-full bg-[#B52B4B] text-white px-6 py-2.5 text-xs font-semibold"
            >
              Show All Jewellery
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6 mt-2">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
              {loadingMore &&
                Array.from({
                  length: Math.min(4, remainingCount),
                }).map((_, idx) => (
                  <ProductCardSkeleton key={`load-more-skel-${idx}`} />
                ))}
            </div>

            {hasMoreProducts && (
              <div className="mt-8 flex flex-col items-center gap-2.5">
                <p className="text-xs text-[#6E4D55]">
                  Showing {visibleProducts.length} of {filteredProducts.length} creations
                </p>
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] disabled:opacity-70 text-white px-7 py-3 text-xs sm:text-sm font-semibold shadow-sm transition"
                >
                  {loadingMore
                    ? "Loading more pieces..."
                    : `Load More Jewellery (+${Math.min(PRODUCTS_PAGE_SIZE, remainingCount)})`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 5. Editorial Promise Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <div className="rounded-3xl bg-gradient-to-r from-[#FBEAE3] via-[#FFF6F2] to-[#FBEAE3] border border-[#E6D5CF] px-6 py-8 sm:px-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 rounded-full bg-white border border-[#E6D5CF] shadow-xs flex items-center justify-center shrink-0 text-[#B52B4B]">
              <ShieldCheck className="w-6 h-6" strokeWidth={1.5} />
            </div>
            <div>
              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#2A181D]">
                {settings.promiseTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#5D3D44] mt-1 leading-relaxed">
                {settings.promiseDescription}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setVideoCallModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E6D5CF] hover:border-[#B52B4B] text-[#2A181D] hover:text-[#B52B4B] px-5 py-3 text-xs font-semibold transition"
            >
              <Video className="w-4 h-4 text-[#B52B4B]" />
              Video Styling
            </button>
            <Link
              href="/orders"
              className="rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-6 py-3 text-xs font-semibold shadow-sm transition"
            >
              Track My Orders
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
