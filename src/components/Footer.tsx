"use client";

import React from "react";
import Link from "next/link";
import { MapPin, Phone, Mail, ShieldCheck } from "lucide-react";
import { SHOP_DETAILS } from "@/lib/site";
import { ShopLocationMap } from "@/components/ShopLocationMap";
import { useStore } from "@/context/StoreContext";

export function Footer() {
  const { settings, categories, setSelectedCategory } = useStore();

  return (
    <footer className="bg-[#FBEAE3] border-t border-[#E6D5CF] text-[#2A181D] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <p className="font-editorial text-3xl font-semibold tracking-[0.06em]">
            {settings.brandName} {settings.brandSubtitle.toUpperCase()}
          </p>
          <p className="text-[10px] tracking-[0.3em] uppercase text-[#B52B4B] font-semibold mt-0.5">
            {settings.footerTagline}
          </p>
          <p className="text-xs text-[#5D3D44] leading-relaxed mt-3">
            {settings.footerDescription}
          </p>

          {/* Social Links */}
          <div className="flex items-center gap-2.5 mt-4">
            <a
              href={SHOP_DETAILS.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Sona Jewellers on Instagram"
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E6D5CF] hover:border-[#B52B4B] px-3 py-1.5 text-[11px] font-semibold text-[#2A181D] hover:text-[#B52B4B] transition"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              Instagram
            </a>
            <a
              href={SHOP_DETAILS.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Sona Jewellers on Facebook"
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E6D5CF] hover:border-[#B52B4B] px-3 py-1.5 text-[11px] font-semibold text-[#2A181D] hover:text-[#B52B4B] transition"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
              </svg>
              Facebook
            </a>
          </div>
        </div>

        <div>
          <h4 className="font-editorial text-lg font-semibold mb-3">
            Collections
          </h4>
          <ul className="space-y-2 text-xs text-[#4A2E35]">
            {categories.slice(0, 6).map((cat) => (
              <li key={cat.slug}>
                <Link
                  href="/#collection"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className="hover:text-[#B52B4B]"
                >
                  {cat.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-editorial text-lg font-semibold mb-3">
            Patron Services
          </h4>
          <ul className="space-y-2 text-xs text-[#4A2E35]">
            <li>
              <Link href="/orders" className="hover:text-[#B52B4B]">
                Track My Orders
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="hover:text-[#B52B4B]">
                Saved Wishlist
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-[#B52B4B]">
                Trousseau Bag &amp; COD Checkout
              </Link>
            </li>
            <li className="inline-flex items-center gap-1.5 text-[#B52B4B] font-medium pt-1">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                100% Customer Boutique • COD • {settings.deliveryTimelineLabel}
              </span>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="font-editorial text-lg font-semibold">
            Visit Our Showroom
          </h4>
          <div className="space-y-2 text-xs text-[#4A2E35]">
            <a
              href={SHOP_DETAILS.mapShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2 hover:text-[#B52B4B] transition"
            >
              <MapPin className="w-4 h-4 text-[#B52B4B] shrink-0 mt-0.5" />
              <span>{SHOP_DETAILS.address}</span>
            </a>
            <a
              href={`tel:${SHOP_DETAILS.phoneTel}`}
              className="flex items-center gap-2 hover:text-[#B52B4B] transition"
            >
              <Phone className="w-4 h-4 text-[#B52B4B] shrink-0" />
              <span>{SHOP_DETAILS.phoneDisplay}</span>
            </a>
            <a
              href={`mailto:${SHOP_DETAILS.email}`}
              className="flex items-center gap-2 hover:text-[#B52B4B] transition"
            >
              <Mail className="w-4 h-4 text-[#B52B4B] shrink-0" />
              <span>{SHOP_DETAILS.email}</span>
            </a>
          </div>

          <ShopLocationMap />
        </div>
      </div>

      <div className="border-t border-[#E6D5CF] py-4 px-4 text-center text-[11px] text-[#6E4D55] space-y-1">
        <p>
          &copy; 2026 {settings.brandName} {settings.brandSubtitle}, Jabalpur. All rights reserved.
        </p>
        <p>
          Developed by{" "}
          <Link
            href="/developedby"
            className="font-semibold text-[#B52B4B] hover:underline"
          >
            Softmax.in
          </Link>
        </p>
      </div>
    </footer>
  );
}
