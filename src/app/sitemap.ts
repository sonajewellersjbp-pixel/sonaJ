import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getFirestore } from "firebase-admin/firestore";
import { INITIAL_PRODUCTS } from "@/lib/catalog";
import { getFirebaseAdminApp } from "@/lib/firebase-admin";
import { resolveImageUrl } from "@/lib/image-url";
import { getSiteUrl } from "@/lib/site";
import { Product } from "@/types";

async function getAllProductsForSitemap(): Promise<
  Array<{ id: string; updatedAt?: string; images?: string[] }>
> {
  const map = new Map<
    string,
    { id: string; updatedAt?: string; images?: string[] }
  >();

  for (const item of INITIAL_PRODUCTS) {
    map.set(item.id, {
      id: item.id,
      images: item.images,
    });
  }

  const adminApp = getFirebaseAdminApp();
  if (adminApp) {
    try {
      const snap = await getFirestore(adminApp).collection("products").get();
      for (const docSnap of snap.docs) {
        const data = docSnap.data() as Partial<Product> & {
          updatedAt?: string;
          createdAt?: string;
        };
        const productId = (data.id || docSnap.id).trim();
        if (!productId) continue;
        map.set(productId, {
          id: productId,
          updatedAt: data.updatedAt || data.createdAt,
          images: Array.isArray(data.images) ? data.images : undefined,
        });
      }
    } catch {
      // Fallback gracefully to INITIAL_PRODUCTS when Firestore is unreachable
    }
  }

  return Array.from(map.values());
}

function toAbsoluteUrl(siteUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${siteUrl}${cleanPath}`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  const siteUrl = getSiteUrl();
  const now = new Date();
  const products = await getAllProductsForSitemap();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
  ];

  const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
    url: `${siteUrl}/products/${encodeURIComponent(product.id)}`,
    lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
    changeFrequency: "weekly",
    priority: 0.8,
    ...(product.images && product.images.length > 0
      ? {
          images: product.images
            .slice(0, 4)
            .map((img) => toAbsoluteUrl(siteUrl, resolveImageUrl(img))),
        }
      : {}),
  }));

  return [...staticEntries, ...productEntries];
}
