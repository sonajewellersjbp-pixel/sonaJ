# sonaJ

# Sona Jewellers — Luxury Indian Ethnic & Bridal Jewellery Storefront

A production-ready Next.js App Router e-commerce storefront for **Sona Jewellers**, designed with a Warm Blush Peach (`#FBEAE3`), Pure White (`#FFFFFF`), and Deep Berry Crimson (`#B52B4B`) editorial aesthetic.

## Key Features
- **Firebase Authentication**: Customer login with **Google** and **Facebook** (`src/lib/firebase.ts`). Automatically stores user records in Firestore `users/{uid}` with `isAdmin: false` (admin operations are reserved for the companion Flutter Admin app).
- **Nodemailer Welcome & Order Emails**: Dispatches a styled HTML welcome email on customer sign-in (`POST /api/auth/welcome-email`) and order confirmation emails (`POST /api/orders`).
- **Firestore Multi-Image Catalog**: Products stored in Firestore `products` collection with multiple image URLs (`images: string[]`), specifications, and real-time cart/wishlist syncing.
- **Cash on Delivery (COD) + OpenStreetMap Location Sharing**: Checkout (`src/app/checkout/page.tsx`) supports Cash on Delivery, UPI/Card, and Store Pickup, paired with an interactive Leaflet + OpenStreetMap pin picker (`src/components/OpenStreetMapPicker.tsx`) saving coordinates & OSM links into Firestore `orders`.
- **Interactive 3D Jewellery Studio**: Real-time Three.js WebGL 3D jewellery inspection (`src/components/Jewellery3DViewer.tsx`) on the homepage and on every product detail page.
- **Editorial UI**: Top announcement slider, sticky minimal header, pill-shaped search bar with Camera & Voice search, full-bleed bridal hero, scrollable trust-badge strip, 2-column 'Shop by Catalog' grid, floating INR currency selector (bottom-left), stacked 'Book Live Video Call' + WhatsApp buttons (bottom-right), and fixed mobile bottom nav bar with notification badges.

## Setup
1. Copy `.env.example` to `.env.local` and fill in your Firebase Web App credentials and Nodemailer SMTP credentials.
2. Enable **Google** and **Facebook** sign-in providers in Firebase Console -> Authentication -> Sign-in method.
3. Deploy `firestore.rules` to your Firebase project.
4. Run locally:
   ```bash
   npm run dev
   ```
