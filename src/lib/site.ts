import { StorefrontSettings } from "@/types";

export const SHOP_DETAILS = {
  name: "Sona Jewellers",
  tagline: "Jabalpur • Heritage Showroom",
  phoneDisplay: "+91 88788 45106",
  phoneTel: "+918878845106",
  whatsappNumber:
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "918878845106",
  email: "sonajewellersjbp@gmail.com",
  address:
    "838, KAMANIYA GATE, opp. to Jain Mandir Road, Uprainganj, Jabalpur, Madhya Pradesh 482002",
  shortAddress: "Kamaniya Gate, Uprainganj, Jabalpur",
  mapShareUrl: "https://share.google/unh60VKzvkqx3DZQB",
  coordinates: {
    lat: 23.1768,
    lng: 79.9322,
  },
  instagramUrl:
    "https://www.instagram.com/sona_jewellers_jabalpur?knvt=c2g3dnI1aGs1NHNs",
  facebookUrl: "https://www.facebook.com/share/1aBYGqnxzM/",
} as const;

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  siteTitle:
    "Sona Jewellers Jabalpur | One Gram, AD, Turkish & Temple Jewellery",
  brandName: "SONA",
  brandSubtitle: "Jewellers",
  heroImage: "/images/hero-bridal.jpg",
  heroBadge: "Festive Trousseau 2026",
  heroTitle: "Heirloom Grace, Crafted in Warm Blush & Gold",
  heroSubtitle:
    "Discover our curated jewellery collections—with Cash on Delivery and live doorstep location checkout.",
  heroPrimaryCta: "Shop Festive Edit",
  heroSecondaryCta: "Browse Categories",
  deliveryTimelineLabel: "7 Days Delivery",
  freeShippingThresholdINR: 3999,
  shippingFeeINR: 150,
  trustBadges: [
    {
      id: "badge-store-pickup",
      title: "Store Pickup",
      desc: "Reserve online & collect at our Kamaniya Gate, Jabalpur showroom",
      icon: "store",
    },
    {
      id: "badge-delivery",
      title: "7 Days Delivery",
      desc: "Insured pan-India delivery on every order",
      icon: "truck",
    },
    {
      id: "badge-cod",
      title: "Cash on Delivery",
      desc: "Pay in cash or UPI upon delivery across India",
      icon: "credit-card",
    },
    {
      id: "badge-pin",
      title: "Live Delivery Pin",
      desc: "Pin your exact doorstep location on the map at checkout",
      icon: "map-pin",
    },
  ],
  announcements: [
    "Complimentary Pan-India Shipping on Orders Above ₹3,999 • Cash on Delivery Available",
    "Book a 1-on-1 Live Video Shopping Call with Our Jabalpur Stylists",
    "New Gram Jewellery, Rajwadi, AD & Mosonite Festive Edit",
    "Visit Our Showroom at Kamaniya Gate, Jabalpur • 7 Days Delivery",
  ],
  footerTagline: SHOP_DETAILS.tagline,
  footerDescription:
    "Handcrafted Gram jewellery, Rajwadi, AD, Mosonite, South Indian necklaces, and Semi classic sets—curated with heritage artistry in Jabalpur.",
  promiseTitle: "Customer-First Delivery Guarantee",
  promiseDescription:
    "Sign in with Google to save your wishlist across visits and receive a welcome gift email. Order confidently with Cash on Delivery, free shipping above ₹3,999, and live doorstep location sharing.",
  notifyOnNewOrder: true,
  notifyOnUserSignIn: true,
  notifyOnOrderCancel: true,
};

/**
 * Resolves the canonical site URL from `.env.local` (`NEXT_PUBLIC_SITE_URL`)
 * with safe normalization and no trailing slash.
 */
export function getSiteUrl(): string {
  const vercelUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "";
  const raw = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    vercelUrl ||
    "https://jewellerybysona.in"
  ).trim();

  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}
