import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { HeaderAndBanner } from "@/components/HeaderAndBanner";
import { OverlaysAndFloaters } from "@/components/OverlaysAndFloaters";
import { Footer } from "@/components/Footer";
import { getSiteUrl } from "@/lib/site";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const siteUrl = getSiteUrl();

const SEO_KEYWORDS = [
  "Sona Jewellers",
  "Sona Jewellers Jabalpur",
  "Jewellery shop in Jabalpur",
  "Best jewellery shop in Jabalpur",
  "Artificial jewellery shop Jabalpur",
  "Jewellery shop in Kamaniya Gate",
  "One gram jewellery",
  "1 gram jewellery",
  "Sona Jewellers one gram jewellery",
  "American Diamond Jewellery",
  "AD jewellery",
  "Rajwadi jewellery",
  "Mosonite set",
  "Monzonite set",
  "Turkish jewellery",
  "Long moti set",
  "Moti mala",
  "Mirror work jewellery",
  "Daily wear earrings",
  "Daily wear necklace",
  "Light weight jewellery",
  "Temple Jewellery in Jabalpur",
  "South Indian necklace",
  "Semi classic jewellery",
  "Combo jewellery sets",
  "Bangles",
  "Earrings",
  "Bahubali kaanchain",
  "Premium jewellery under budget",
  "Cash on Delivery jewellery",
];

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default:
      "Sona Jewellers Jabalpur | One Gram, AD, Turkish & Temple Jewellery",
    template: "%s | Sona Jewellers Jabalpur",
  },
  description:
    "Sona Jewellers, Kamaniya Gate, Jabalpur — your trusted jewellery shop for One Gram jewellery, American Diamond (AD) jewellery, Rajwadi, Turkish jewellery, Monzonite sets, Long Moti sets, Moti mala, Mirror work jewellery, Daily wear earrings & necklaces, Light weight jewellery, Temple jewellery and Semi classic sets. Premium jewellery under budget with Cash on Delivery across India.",
  keywords: SEO_KEYWORDS,
  authors: [{ name: "Sona Jewellers", url: siteUrl }],
  creator: "Sona Jewellers",
  publisher: "Sona Jewellers",
  applicationName: "Sona Jewellers",
  category: "Shopping",
  alternates: {
    canonical: siteUrl,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Sona Jewellers",
    title:
      "Sona Jewellers Jabalpur | One Gram, AD, Turkish & Temple Jewellery",
    description:
      "Shop One Gram jewellery, AD jewellery, Rajwadi, Turkish jewellery, Monzonite sets, Moti mala, Daily wear jewellery & Temple jewellery at Sona Jewellers, Kamaniya Gate, Jabalpur. Cash on Delivery available across India.",
    images: [
      {
        url: "/images/hero-bridal.jpg",
        width: 1200,
        height: 630,
        alt: "Sona Jewellers Jabalpur — One Gram, AD & Temple Jewellery",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Sona Jewellers Jabalpur | One Gram, AD, Turkish & Temple Jewellery",
    description:
      "Best jewellery shop in Jabalpur for One Gram, AD, Turkish & Temple jewellery. Cash on Delivery across India.",
    images: ["/images/hero-bridal.jpg"],
  },
  icons: {
    icon: "/favicon.ico",
  },
};

const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "JewelryStore",
  "@id": `${siteUrl}/#store`,
  name: "Sona Jewellers",
  image: `${siteUrl}/images/hero-bridal.jpg`,
  url: siteUrl,
  telephone: "+91-88788-45106",
  priceRange: "₹₹",
  address: {
    "@type": "PostalAddress",
    streetAddress:
      "838, Kamaniya Gate, opp. Jain Mandir Road, Uprainganj",
    addressLocality: "Jabalpur",
    addressRegion: "Madhya Pradesh",
    postalCode: "482002",
    addressCountry: "IN",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 23.1768,
    longitude: 79.9322,
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "10:30",
      closes: "21:00",
    },
  ],
  sameAs: [
    "https://www.instagram.com/sona_jewellers_jabalpur",
    "https://www.facebook.com/share/1aBYGqnxzM/",
  ],
  description:
    "Sona Jewellers is a jewellery shop in Kamaniya Gate, Jabalpur offering One Gram jewellery, AD jewellery, Rajwadi, Turkish jewellery, Monzonite sets, Moti mala, Daily wear jewellery and Temple jewellery at budget-friendly prices with Cash on Delivery across India.",
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteUrl}/#website`,
  url: siteUrl,
  name: "Sona Jewellers",
  publisher: { "@id": `${siteUrl}/#store` },
  potentialAction: {
    "@type": "SearchAction",
    target: `${siteUrl}/#collection?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${cormorant.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-[#2A181D]">
        <StoreProvider>
          <HeaderAndBanner />
          <main className="flex-1 pb-20 md:pb-0">{children}</main>
          <Footer />
          <OverlaysAndFloaters />
        </StoreProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([localBusinessJsonLd, websiteJsonLd]),
          }}
        />
      </body>
    </html>
  );
}