"use client";

import React, { useEffect, useRef } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { SHOP_DETAILS } from "@/lib/site";

export function ShopLocationMap() {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<import("leaflet").Map | null>(null);

  useEffect(() => {
    const id = "leaflet-css-cdn";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      if (!mapRef.current || instanceRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !mapRef.current) return;

      const { lat, lng } = SHOP_DETAILS.coordinates;
      const map = L.map(mapRef.current, {
        center: [lat, lng],
        zoom: 16,
        zoomControl: false,
        attributionControl: false,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      const pin = L.circleMarker([lat, lng], {
        radius: 9,
        color: "#FFFFFF",
        weight: 3,
        fillColor: "#B52B4B",
        fillOpacity: 1,
      }).addTo(map);

      pin.bindPopup(
        `<div style="font-size:11px;line-height:1.4;color:#2A181D;"><strong>${SHOP_DETAILS.name}</strong><br/>838, Kamaniya Gate, Uprainganj<br/>Jabalpur, MP 482002</div>`
      );

      instanceRef.current = map;
    };

    init();

    return () => {
      cancelled = true;
      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="rounded-2xl border border-[#E6D5CF] bg-white overflow-hidden shadow-xs">
      <div className="relative h-36 w-full bg-[#FBEAE3]/40">
        <div ref={mapRef} className="w-full h-full z-0" />
        <a
          href={SHOP_DETAILS.mapShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-2 right-2 z-[400] inline-flex items-center gap-1 rounded-full bg-white/95 hover:bg-[#B52B4B] hover:text-white text-[#2A181D] border border-[#E6D5CF] px-2.5 py-1 text-[10px] font-semibold shadow-sm transition"
        >
          <MapPin className="w-3 h-3 text-[#B52B4B] group-hover:text-white" />
          Open Showroom Map
          <ExternalLink className="w-2.5 h-2.5" />
        </a>
      </div>
      <div className="px-3 py-2 bg-white border-t border-[#E6D5CF] flex items-center justify-between gap-2 text-[10px] text-[#5D3D44]">
        <span className="truncate font-medium">
          838, Kamaniya Gate, Opp. Jain Mandir Rd
        </span>
        <a
          href={SHOP_DETAILS.mapShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 font-semibold text-[#B52B4B] hover:underline"
        >
          Directions
        </a>
      </div>
    </div>
  );
}
