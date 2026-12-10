"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban,
  ExternalLink,
  MapPin,
  PackageCheck,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { FALLBACK_PRODUCT_IMAGE, resolveImageUrl } from "@/lib/image-url";

export default function OrdersPage() {
  const { orders, refreshOrders, cancelOrder, currency } = useStore();
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  const handleConfirmCancel = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelOrder(orderId);
      setConfirmCancelId(null);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="pb-6 border-b border-[#E6D5CF]">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#B52B4B]">
          Patron Order Tracking
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2A181D] mt-1">
          My Orders ({orders.length})
        </h1>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-3xl bg-[#FBEAE3]/45 border border-[#E6D5CF] py-16 px-6 text-center mt-8">
          <PackageCheck
            className="w-12 h-12 text-[#B52B4B]/45 mx-auto mb-3"
            strokeWidth={1.25}
          />
          <h2 className="font-editorial text-2xl font-semibold text-[#2A181D]">
            No orders placed yet
          </h2>
          <p className="text-xs sm:text-sm text-[#6E4D55] mt-1 mb-6">
            Once you place a Cash on Delivery or Store Pickup order, you can track its status and pinned delivery location here.
          </p>
          <Link
            href="/#collection"
            className="rounded-full bg-[#B52B4B] text-white px-7 py-3 text-xs font-semibold"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-5 mt-8">
          {orders.map((order) => {
            const isCod = order.paymentMethod === "COD";
            const canCancelCod = isCod && order.status === "pending";
            const isCancelled = order.status === "cancelled";

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#E6D5CF] bg-white overflow-hidden"
              >
                <div className="bg-[#FBEAE3] px-5 py-3.5 border-b border-[#E6D5CF] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-bold text-[#2A181D]">
                      {order.orderNumber}
                    </span>
                    <span className="text-[#6E4D55]">
                      {order.createdAt && !Number.isNaN(Date.parse(order.createdAt))
                        ? new Date(order.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "Recent"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E6D5CF] px-3 py-1 font-semibold text-[#B52B4B]">
                      <Truck className="w-3.5 h-3.5" />
                      {isCod
                        ? "Cash on Delivery"
                        : order.paymentMethod === "STORE_PICKUP"
                          ? "Store Pickup"
                          : "UPI / Card"}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 font-semibold capitalize ${
                        isCancelled
                          ? "bg-[#2A181D]/15 text-[#2A181D]"
                          : order.status === "pending"
                            ? "bg-white text-[#B52B4B] border border-[#B52B4B]/40"
                            : "bg-[#B52B4B] text-white"
                      }`}
                    >
                      {order.status === "pending" ? "Pending Acceptance" : order.status}
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {order.items.map((item) => (
                      <div
                        key={`${order.id}-${item.productId}-${item.selectedFinish}`}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FBEAE3]/30 border border-[#E6D5CF]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveImageUrl(item.product?.images?.[0])}
                          alt={item.product?.name || "Jewellery piece"}
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackApplied) {
                              img.dataset.fallbackApplied = "1";
                              img.src = FALLBACK_PRODUCT_IMAGE;
                            }
                          }}
                          className="w-14 h-16 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#2A181D] truncate">
                            {item.product?.name || "Jewellery Piece"}
                          </p>
                          <p className="text-[11px] text-[#6E4D55]">
                            {item.selectedFinish} &times; {item.quantity}
                          </p>
                          <p className="text-xs font-bold text-[#B52B4B] mt-0.5">
                            {formatPrice(
                              (item.product?.priceINR || 0) * item.quantity,
                              currency
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E6D5CF] text-xs">
                    <div className="space-y-0.5 text-[#4A2E35]">
                      <p>
                        <strong>Deliver to:</strong> {order.deliveryAddress?.street || ""},{" "}
                        {order.deliveryAddress?.city || ""} - {order.deliveryAddress?.pincode || ""}
                      </p>
                      {order.location && (
                        <a
                          href={order.location.osmUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#B52B4B] hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Pinned Delivery Location ({order.location.lat.toFixed(4)},{" "}
                          {order.location.lng.toFixed(4)})
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-base font-bold text-[#2A181D]">
                      Total: {formatPrice(order.totalINR, currency)}
                    </p>
                  </div>

                  {/* COD Cancellation Control (allowed only before Admin accepts) */}
                  {isCod && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6D5CF]/60 text-xs">
                      {canCancelCod ? (
                        confirmCancelId === order.id ? (
                          <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                            <span className="text-[#5D3D44] font-medium">
                              Cancel this Cash on Delivery order before admin acceptance?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={cancellingId === order.id}
                                onClick={() => handleConfirmCancel(order.id)}
                                className="rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-4 py-1.5 font-semibold transition disabled:opacity-60"
                              >
                                {cancellingId === order.id
                                  ? "Cancelling..."
                                  : "Yes, Cancel Order"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="rounded-full border border-[#E6D5CF] px-3.5 py-1.5 font-medium text-[#4A2E35] hover:border-[#B52B4B]"
                              >
                                Keep Order
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span className="text-[#6E4D55]">
                              Awaiting atelier acceptance — COD cancellation available.
                            </span>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(order.id)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-[#FBEAE3] px-4 py-1.5 font-semibold transition"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Cancel COD Order
                            </button>
                          </>
                        )
                      ) : isCancelled ? (
                        <span className="text-[#6E4D55]">
                          Cancelled{order.cancelReason ? ` • ${order.cancelReason}` : ""}
                        </span>
                      ) : (
                        <span className="text-[#1F7A4C] font-medium">
                          Accepted by Sona Atelier — COD cancellation is now closed.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
