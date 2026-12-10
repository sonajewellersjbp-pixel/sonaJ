"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Search, ExternalLink } from "lucide-react";
import { OrderLocation } from "@/types";

interface OpenStreetMapPickerProps {
  value: OrderLocation | null;
  onChange: (loc: OrderLocation) => void;
  onAddressAutofill?: (parts: {
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }) => void;
}

export function OpenStreetMapPicker({
  value,
  onChange,
  onAddressAutofill,
}: OpenStreetMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").CircleMarker | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    "Click on the map, search your area, or tap GPS to share your exact delivery location."
  );

  // Load Leaflet CSS from CDN cleanly once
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

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { Accept: "application/json" } }
      );
      const data = await res.json();
      const displayName =
        data?.display_name || `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
      const osmUrl = `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`;

      onChange({ lat, lng, displayName, osmUrl });
      setStatusMsg(`Pinned: ${displayName}`);

      if (data?.address && onAddressAutofill) {
        const addr = data.address;
        onAddressAutofill({
          street: [addr.house_number, addr.road, addr.suburb || addr.neighbourhood]
            .filter(Boolean)
            .join(", "),
          city: addr.city || addr.town || addr.village || addr.state_district || "",
          state: addr.state || "",
          pincode: addr.postcode || "",
        });
      }
    } catch {
      const osmUrl = `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`;
      onChange({
        lat,
        lng,
        displayName: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`,
        osmUrl,
      });
    }
  };

  useEffect(() => {
    let cancelled = false;
    const initMap = async () => {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      const initialLat = value?.lat ?? 23.1768; // Jabalpur Showroom default
      const initialLng = value?.lng ?? 79.9322;

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: 13,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      const marker = L.circleMarker([initialLat, initialLng], {
        radius: 10,
        color: "#FFFFFF",
        weight: 3,
        fillColor: "#B52B4B",
        fillOpacity: 1,
      }).addTo(map);

      map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
        const { lat, lng } = ev.latlng;
        marker.setLatLng([lat, lng]);
        reverseGeocode(lat, lng);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    };

    initMap();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const moveMapPin = (lat: number, lng: number) => {
    if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.setView([lat, lng], 16, { animate: true });
      markerRef.current.setLatLng([lat, lng]);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
          searchTerm
        )}&limit=1`
      );
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const lat = parseFloat(results[0].lat);
        const lng = parseFloat(results[0].lon);
        moveMapPin(lat, lng);
        await reverseGeocode(lat, lng);
      } else {
        setStatusMsg("No matching address found. Try a nearby landmark or pin directly on the map.");
      }
    } catch {
      setStatusMsg("Could not search address right now. You can click directly on the map to pin.");
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg("Browser geolocation is not supported on this device.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        moveMapPin(lat, lng);
        await reverseGeocode(lat, lng);
        setLocating(false);
      },
      () => {
        setStatusMsg("Location permission declined. Please click directly on the map to pin your address.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="rounded-2xl border border-[#E6D5CF] bg-white overflow-hidden">
      <div className="bg-[#FBEAE3] px-4 py-3 border-b border-[#E6D5CF] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#B52B4B]" strokeWidth={1.6} />
          <div>
            <p className="text-sm font-semibold text-[#2A181D]">
              Pin Your Delivery Location
            </p>
            <p className="text-[11px] text-[#6E4D55]">
              Helps our insured jewellery courier reach your exact doorstep
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60"
        >
          <Navigation className="w-3.5 h-3.5" strokeWidth={1.6} />
          {locating ? "Locating..." : "Use My GPS"}
        </button>
      </div>

      <div className="p-3 border-b border-[#E6D5CF] bg-white">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#7A5B63] absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="Search area, street, or city (e.g., Kamaniya Gate, Jabalpur)"
              className="w-full rounded-full border border-[#E6D5CF] bg-[#FBEAE3]/35 pl-10 pr-4 py-2 text-xs sm:text-sm text-[#2A181D] focus:outline-none focus:border-[#B52B4B]"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleSearch()}
            disabled={searching}
            className="rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-[#B52B4B] hover:text-white px-4 py-2 text-xs font-semibold transition"
          >
            {searching ? "Finding..." : "Pin Area"}
          </button>
        </div>
      </div>

      <div ref={mapContainerRef} className="w-full h-64 sm:h-72 z-0" />

      <div className="px-4 py-3 bg-[#FBEAE3]/50 border-t border-[#E6D5CF] text-xs text-[#4A2E35] flex flex-wrap items-center justify-between gap-2">
        <span className="line-clamp-2 flex-1">{statusMsg}</span>
        {value && (
          <a
            href={value.osmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#B52B4B] hover:underline shrink-0"
          >
            View Pinned Map
            <ExternalLink className="w-3 h-3" strokeWidth={1.6} />
          </a>
        )}
      </div>
    </div>
  );
}
