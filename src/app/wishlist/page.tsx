// "use client";

// import React, { useMemo } from "react";
// import Link from "next/link";
// import { ArrowRight, Heart } from "lucide-react";
// import { useStore } from "@/context/StoreContext";
// import { ProductCard } from "@/components/ProductCard";

// export default function WishlistPage() {
//   const { products, favorites } = useStore();

//   const savedProducts = useMemo(
//     () => products.filter((p) => favorites.includes(p.id)),
//     [products, favorites]
//   );

//   return (
//     <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
//       <div className="pb-6 border-b border-[#E6D5CF]">
//         <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
//           Curated Favorites
//         </p>
//         <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
//           Your Saved Wishlist ({savedProducts.length})
//         </h1>
//       </div>

//       {savedProducts.length === 0 ? (
//         <div className="rounded-3xl bg-[#FBEAE3]/45 border border-[#E6D5CF] py-16 px-6 text-center mt-8">
//           <Heart
//             className="w-12 h-12 text-[#B52B4B]/45 mx-auto mb-3"
//             strokeWidth={1.25}
//           />
//           <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
//             No saved jewellery pieces yet
//           </h2>
//           <p className="text-xs sm:text-sm text-[#6E4D55] mt-1 mb-6">
//             Tap the heart icon on any Sona Jewellers design to save it for your wedding or festive look.
//           </p>
//           <Link
//             href="/#collection"
//             className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-7 py-3 text-xs font-semibold"
//           >
//             Browse Jewellery
//             <ArrowRight className="w-4 h-4" />
//           </Link>
//         </div>
//       ) : (
//         <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6 mt-8">
//           {savedProducts.map((product) => (
//             <ProductCard key={product.id} product={product} />
//           ))}
//         </div>
//       )}
//     </div>
//   );
// }
"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Heart } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";

export default function WishlistPage() {
  const { products, favorites } = useStore();

  const savedProducts = useMemo(
    () => products.filter((p) => favorites.includes(p.id)),
    [products, favorites]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="pb-6 border-b border-[#E6D5CF]">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
          Curated Favorites
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
          Your Saved Wishlist ({savedProducts.length})
        </h1>
      </div>

      {savedProducts.length === 0 ? (
        <div className="rounded-3xl bg-[#FBEAE3]/45 border border-[#E6D5CF] py-16 px-6 text-center mt-8">
          <Heart
            className="w-12 h-12 text-[#B52B4B]/45 mx-auto mb-3"
            strokeWidth={1.25}
          />
          <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
            No saved jewellery pieces yet
          </h2>
          <p className="text-xs sm:text-sm text-[#6E4D55] mt-1 mb-6">
            Tap the heart icon on any Sona Jewellers design to save it for your wedding or festive look.
          </p>
          <Link
            href="/#collection"
            className="inline-flex items-center gap-2 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-7 py-3 text-xs font-semibold"
          >
            Browse Jewellery
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6 mt-8">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}