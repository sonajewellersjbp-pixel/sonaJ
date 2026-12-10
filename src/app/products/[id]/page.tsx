import React, { Suspense } from "react";
import { INITIAL_PRODUCTS, getProductById } from "@/lib/catalog";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export function generateStaticParams() {
  return INITIAL_PRODUCTS.map((p) => ({ id: p.id }));
}

async function ProductDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const initialProduct = getProductById(id) ?? null;
  const relatedProducts = INITIAL_PRODUCTS.filter((p) => p.id !== id).slice(
    0,
    4
  );

  return (
    <ProductDetailClient
      productId={id}
      initialProduct={initialProduct}
      relatedProducts={relatedProducts}
    />
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6E4D55]">
          Loading Sona Jewellers piece...
        </div>
      }
    >
      <ProductDetailLoader params={params} />
    </Suspense>
  );
}
