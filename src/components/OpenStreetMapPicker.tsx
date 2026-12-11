"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { OrderLocation, SavedLocation } from "@/types";

export interface DetectedAddressParts {
  street?: string;
  landmark?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

interface GeocodeSuggestion {
  id: string;
  title: string;
  subtitle: string;
  displayName: string;
  lat: number;
  lng: number;
  osmUrl: string;
  address: {
    street: string;
    landmark: string;
    city: string;
    state: string;
    pincode: string;
  };
}

interface OpenStreetMapPickerProps {
  value: OrderLocation | null;
  onChange: (loc: OrderLocation) => void;
  onAddressAutofill?: (parts: DetectedAddressParts) => void;
  savedLocations?: SavedLocation[];
  onSelectSavedLocation?: (saved: SavedLocation) => void;
  externalSyncHint?: string;
}

const DEFAULT_LAT = 23.1768; // Jabalpur Showroom default
const DEFAULT_LNG = 79.9322;

function buildOsmUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}

function parseBrowserNominatim(raw: {
  place_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}): GeocodeSuggestion | null {
  const lat = Number(raw.lat);
  const lng = Number(raw.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const addr = raw.address || {};
  const street = Array.from(
    new Set(
      [
        addr.house_number,
        addr.building || addr.amenity || addr.shop,
        addr.road || addr.pedestrian || addr.residential,
        addr.neighbourhood || addr.suburb || addr.quarter || addr.locality,
      ]
        .map((s) => (s || "").trim())
        .filter(Boolean)
    )
  ).join(", ");
  const landmark = (
    addr.amenity ||
    addr.shop ||
    addr.landmark ||
    addr.neighbourhood ||
    addr.suburb ||
    ""
  ).trim();
  const city = (
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.state_district ||
    addr.county ||
    ""
  ).trim();
  const state = (addr.state || "").trim();
  const pincode = (addr.postcode || "").trim();
  const displayName =
    (raw.display_name || "").trim() ||
    [street, city, state, pincode].filter(Boolean).join(", ");
  const parts = displayName.split(",").map((s) => s.trim()).filter(Boolean);
  const title = (raw.name || "").trim() || parts[0] || city || "Location";

  return {
    id: `nom-${raw.place_id ?? `${lat.toFixed(5)}-${lng.toFixed(5)}`}`,
    title,
    subtitle: parts.slice(1, 5).join(", ") || displayName,
    displayName,
    lat,
    lng,
    osmUrl: buildOsmUrl(lat, lng),
    address: {
      street: street || title,
      landmark,
      city,
      state,
      pincode,
    },
  };
}

async function searchGeocodeWithFallback(
  query: string,
  biasLat: number,
  biasLng: number,
  limit: number,
  signal?: AbortSignal
): Promise<GeocodeSuggestion[]> {
  try {
    const res = await fetch(
      `/api/geocode?mode=search&q=${encodeURIComponent(query)}&lat=${biasLat}&lng=${biasLng}&limit=${limit}`,
      { signal }
    );
    if (res.ok) {
      const data = (await res.json()) as { results?: GeocodeSuggestion[] };
      if (Array.isArray(data?.results) && data.results.length > 0) {
        return data.results;
      }
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
  }

  // Direct browser fallback if server proxy had empty results or rate limit
  const effectiveQ = /^\d{6}$/.test(query.trim()) ? `${query.trim()}, India` : query.trim();
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&accept-language=en&limit=${limit}&q=${encodeURIComponent(effectiveQ)}`,
      { headers: { Accept: "application/json" }, signal }
    );
    if (nomRes.ok) {
      const rows = (await nomRes.json()) as Array<Record<string, unknown>>;
      if (Array.isArray(rows) && rows.length > 0) {
        const parsed = rows
          .map((r) => parseBrowserNominatim(r as Parameters<typeof parseBrowserNominatim>[0]))
          .filter((x): x is GeocodeSuggestion => Boolean(x));
        if (parsed.length > 0) return parsed;
      }
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
  }

  try {
    const phoRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(effectiveQ)}&limit=${limit}&lang=en&lat=${biasLat.toFixed(4)}&lon=${biasLng.toFixed(4)}`,
      { headers: { Accept: "application/json" }, signal }
    );
    if (phoRes.ok) {
      const json = (await phoRes.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: Record<string, string | number | undefined>;
        }>;
      };
      if (Array.isArray(json?.features)) {
        return json.features
          .map((feat): GeocodeSuggestion | null => {
            const coords = feat.geometry?.coordinates;
            if (!coords || coords.length < 2) return null;
            const lng = Number(coords[0]);
            const lat = Number(coords[1]);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            const p = feat.properties || {};
            const name = String(p.name || "").trim();
            const street = Array.from(
              new Set(
                [p.housenumber, p.street || name, p.locality, p.district]
                  .map((s) => String(s || "").trim())
                  .filter(Boolean)
              )
            ).join(", ");
            const city = String(p.city || p.county || p.district || "").trim();
            const state = String(p.state || "").trim();
            const pincode = String(p.postcode || "").trim();
            const displayName = Array.from(
              new Set(
                [name, p.street, p.locality, city, state, pincode, p.country]
                  .map((s) => String(s || "").trim())
                  .filter(Boolean)
              )
            ).join(", ");
            const title = name || String(p.street || p.locality || city || "Location");
            return {
              id: `pho-${p.osm_id ?? `${lat.toFixed(5)}-${lng.toFixed(5)}`}`,
              title,
              subtitle: displayName,
              displayName: displayName || title,
              lat,
              lng,
              osmUrl: buildOsmUrl(lat, lng),
              address: {
                street: street || title,
                landmark: String(p.locality || p.district || "").trim(),
                city,
                state,
                pincode,
              },
            };
          })
          .filter((x): x is GeocodeSuggestion => Boolean(x));
      }
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
  }

  return [];
}

export function OpenStreetMapPicker({
  value,
  onChange,
  onAddressAutofill,
  savedLocations = [],
  onSelectSavedLocation,
  externalSyncHint,
}: OpenStreetMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const searchWrapperRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<{ lat: number; lng: number } | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const suppressNextSearchRef = useRef(false);
  const biasCoordsRef = useRef<{ lat: number; lng: number }>({
    lat: value?.lat ?? DEFAULT_LAT,
    lng: value?.lng ?? DEFAULT_LNG,
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [statusMsg, setStatusMsg] = useState(
    "Search your area/PIN, pick a past location, tap GPS, or click/drag the pin."
  );

  // Keep latest coordinates in a ref without triggering autocomplete search
  useEffect(() => {
    if (value) {
      biasCoordsRef.current = { lat: value.lat, lng: value.lng };
    }
  }, [value]);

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

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(ev.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const emitLocation = useCallback(
    (loc: OrderLocation) => {
      lastEmittedRef.current = { lat: loc.lat, lng: loc.lng };
      onChange(loc);
    },
    [onChange]
  );

  const applyPartsToForm = useCallback(
    (parts: DetectedAddressParts, fallbackDisplayName?: string) => {
      if (!onAddressAutofill) return;
      const fallbackFirst = (fallbackDisplayName || "")
        .split(",")[0]
        ?.trim();
      onAddressAutofill({
        street: parts.street || parts.landmark || fallbackFirst || "",
        landmark: parts.landmark || "",
        city: parts.city || "",
        state: parts.state || "",
        pincode: parts.pincode || "",
      });
    },
    [onAddressAutofill]
  );

  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      reverseAbortRef.current?.abort();
      const controller = new AbortController();
      reverseAbortRef.current = controller;
      setReversing(true);

      const fallbackUrl = buildOsmUrl(lat, lng);
      try {
        let data: GeocodeSuggestion | null = null;
        try {
          const res = await fetch(
            `/api/geocode?mode=reverse&lat=${lat}&lng=${lng}`,
            { signal: controller.signal }
          );
          if (res.ok) {
            data = (await res.json()) as GeocodeSuggestion;
          }
        } catch (err) {
          if ((err as Error)?.name === "AbortError") throw err;
        }

        // Direct browser fallback if server reverse endpoint failed
        if (!data || (!data.address?.city && !data.address?.street)) {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`,
            { headers: { Accept: "application/json" }, signal: controller.signal }
          );
          if (nomRes.ok) {
            const raw = (await nomRes.json()) as Parameters<
              typeof parseBrowserNominatim
            >[0];
            const parsed = parseBrowserNominatim({
              ...raw,
              lat: String(lat),
              lon: String(lng),
            });
            if (parsed) data = parsed;
          }
        }

        if (controller.signal.aborted) return;

        const displayName =
          data?.displayName ||
          `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        const osmUrl = data?.osmUrl || fallbackUrl;

        emitLocation({ lat, lng, displayName, osmUrl });
        setStatusMsg(`Pinned: ${displayName}`);

        if (data?.address) {
          applyPartsToForm(data.address, displayName);
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        emitLocation({
          lat,
          lng,
          displayName: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`,
          osmUrl: fallbackUrl,
        });
        setStatusMsg(
          `Pinned Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
        );
      } finally {
        if (!controller.signal.aborted) {
          setReversing(false);
        }
      }
    },
    [applyPartsToForm, emitLocation]
  );

  const moveMapPin = useCallback((lat: number, lng: number, zoom = 17) => {
    if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.setView([lat, lng], zoom, { animate: true });
      markerRef.current.setLatLng([lat, lng]);
    }
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    let cancelled = false;
    const initMap = async () => {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      const initialLat = value?.lat ?? DEFAULT_LAT;
      const initialLng = value?.lng ?? DEFAULT_LNG;
      const initialZoom = value ? 16 : 13;

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: initialZoom,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      // Custom draggable teardrop pin icon
      const pinIcon = L.divIcon({
        className: "sona-map-pin",
        html: `
          <div style="position:relative;width:36px;height:44px;display:flex;align-items:center;justify-content:center;cursor:grab;">
            <span style="position:absolute;bottom:2px;width:16px;height:6px;border-radius:9999px;background:rgba(42,24,29,0.28);filter:blur(1px);"></span>
            <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 6px rgba(42,24,29,0.32));">
              <path d="M17 1C8.716 1 2 7.716 2 16c0 10.5 15 25 15 25s15-14.5 15-25C32 7.716 25.284 1 17 1z" fill="#B52B4B" stroke="#FFFFFF" stroke-width="2.5"/>
              <circle cx="17" cy="16" r="5.5" fill="#FFFFFF"/>
            </svg>
          </div>
        `,
        iconSize: [36, 44],
        iconAnchor: [18, 42],
      });

      const marker = L.marker([initialLat, initialLng], {
        draggable: true,
        icon: pinIcon,
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        map.panTo([pos.lat, pos.lng], { animate: true });
        void reverseGeocode(pos.lat, pos.lng);
      });

      map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
        const { lat, lng } = ev.latlng;
        marker.setLatLng([lat, lng]);
        void reverseGeocode(lat, lng);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    };

    void initMap();

    return () => {
      cancelled = true;
      reverseAbortRef.current?.abort();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      markerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync map when `value` changes externally (e.g., from Saved Location or Address Form)
  useEffect(() => {
    if (!value) return;
    const last = lastEmittedRef.current;
    const isInternal =
      last &&
      Math.abs(last.lat - value.lat) < 0.00001 &&
      Math.abs(last.lng - value.lng) < 0.00001;

    if (!isInternal) {
      moveMapPin(value.lat, value.lng, 16);
    }
  }, [value, moveMapPin]);

  // Debounced live autocomplete suggestions ONLY when searchTerm changes from typing
  useEffect(() => {
    if (suppressNextSearchRef.current) {
      suppressNextSearchRef.current = false;
      return;
    }
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setHasSearched(false);
      try {
        const { lat: biasLat, lng: biasLng } = biasCoordsRef.current;
        const list = await searchGeocodeWithFallback(
          trimmed,
          biasLat,
          biasLng,
          6,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setSuggestions(list);
        setHasSearched(true);
        setDropdownOpen(true);
        setActiveIndex(list.length > 0 ? 0 : -1);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setSuggestions([]);
          setHasSearched(true);
          setDropdownOpen(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  const selectSuggestion = useCallback(
    (item: GeocodeSuggestion) => {
      suppressNextSearchRef.current = true;
      setDropdownOpen(false);
      setSuggestions([]);
      setSearchTerm(
        item.title
          ? `${item.title}${item.address.city && !item.title.toLowerCase().includes(item.address.city.toLowerCase()) ? `, ${item.address.city}` : ""}`
          : item.displayName
      );
      moveMapPin(item.lat, item.lng, 17);
      emitLocation({
        lat: item.lat,
        lng: item.lng,
        displayName: item.displayName,
        osmUrl: item.osmUrl,
      });
      setStatusMsg(`Pinned: ${item.displayName}`);

      // Sync searched map location directly into the form
      applyPartsToForm(item.address, item.displayName);
    },
    [applyPartsToForm, emitLocation, moveMapPin]
  );

  const handleExplicitSearch = async () => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return;
    if (suggestions.length > 0) {
      const chosen = suggestions[Math.max(0, activeIndex)] ?? suggestions[0];
      selectSuggestion(chosen);
      return;
    }

    setSearching(true);
    setHasSearched(false);
    try {
      const { lat: biasLat, lng: biasLng } = biasCoordsRef.current;
      const list = await searchGeocodeWithFallback(trimmed, biasLat, biasLng, 6);
      if (list.length > 0) {
        // Immediately pin top match and update form when user hits Search / Enter
        selectSuggestion(list[0]);
      } else {
        setSuggestions([]);
        setHasSearched(true);
        setDropdownOpen(true);
        setStatusMsg(
          "No matching area found. Try adding city name or PIN code, or click on the map."
        );
      }
    } catch {
      setStatusMsg(
        "Could not search address right now. You can click or drag the pin directly on the map."
      );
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
    setDropdownOpen(false);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        moveMapPin(lat, lng, 17);
        await reverseGeocode(lat, lng);
        setLocating(false);
      },
      () => {
        setStatusMsg(
          "Location permission declined or timed out. Please search or click directly on the map."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 }
    );
  };

  const handleSavedChipClick = (saved: SavedLocation) => {
    setDropdownOpen(false);
    moveMapPin(saved.location.lat, saved.location.lng, 17);
    emitLocation(saved.location);
    setStatusMsg(
      `Using ${saved.source === "order" ? "past order" : "saved"} location: ${saved.label}`
    );
    onSelectSavedLocation?.(saved);
  };

  return (
    <div className="rounded-2xl border border-[#E6D5CF] bg-white overflow-visible">
      {/* Header */}
      <div className="bg-[#FBEAE3] px-4 py-3 border-b border-[#E6D5CF] rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#B52B4B]" strokeWidth={1.6} />
          <div>
            <p className="text-sm font-semibold text-[#2A181D]">
              2. Pin &amp; Search Delivery Location
            </p>
            <p className="text-[11px] text-[#6E4D55]">
              Synced with your address form — search, use GPS, or drag the pin
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#B52B4B] hover:bg-[#931F3B] text-white px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Navigation className="w-3.5 h-3.5" strokeWidth={1.6} />
          )}
          {locating ? "Detecting GPS..." : "Use Current Location"}
        </button>
      </div>

      {/* Blinkit-style Saved & Past Order Locations */}
      {savedLocations.length > 0 && (
        <div className="px-3.5 py-2.5 border-b border-[#E6D5CF] bg-[#FFFDFC]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6E4D55]">
              <Clock className="w-3.5 h-3.5 text-[#B52B4B]" />
              Saved &amp; Past Order Locations
            </span>
            <span className="text-[10px] text-[#8A6A72]">
              Tap to reuse pin &amp; address
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {savedLocations.map((saved) => {
              const isActive =
                value &&
                Math.abs(value.lat - saved.location.lat) < 0.0005 &&
                Math.abs(value.lng - saved.location.lng) < 0.0005;

              return (
                <button
                  key={saved.id}
                  type="button"
                  onClick={() => handleSavedChipClick(saved)}
                  className={`shrink-0 max-w-[235px] text-left rounded-xl border px-3 py-2 transition ${
                    isActive
                      ? "bg-[#FBEAE3] border-[#B52B4B] shadow-xs"
                      : "bg-white border-[#E6D5CF] hover:border-[#B52B4B]/60 hover:bg-[#FBEAE3]/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A181D] truncate">
                      <MapPin className="w-3 h-3 text-[#B52B4B] shrink-0" />
                      <span className="truncate">{saved.label}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-[#FBEAE3] text-[#B52B4B] px-1.5 py-0.5 text-[9px] font-bold uppercase">
                      {saved.source === "order" ? "Past Order" : "Saved"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5D3D44] truncate mt-0.5">
                    {[saved.street, saved.city, saved.pincode]
                      .filter(Boolean)
                      .join(", ") || saved.location.displayName}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Accurate Autocomplete Search Bar */}
      <div
        ref={searchWrapperRef}
        className="p-3 border-b border-[#E6D5CF] bg-white relative z-[500]"
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#7A5B63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                const next = e.target.value;
                suppressNextSearchRef.current = false;
                setSearchTerm(next);
                if (next.trim().length < 2) {
                  setSuggestions([]);
                  setDropdownOpen(false);
                  setHasSearched(false);
                  setActiveIndex(-1);
                }
              }}
              onFocus={() => {
                if (suggestions.length > 0 || hasSearched) setDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && suggestions.length > 0) {
                  e.preventDefault();
                  setDropdownOpen(true);
                  setActiveIndex((prev) => (prev + 1) % suggestions.length);
                } else if (e.key === "ArrowUp" && suggestions.length > 0) {
                  e.preventDefault();
                  setDropdownOpen(true);
                  setActiveIndex(
                    (prev) => (prev - 1 + suggestions.length) % suggestions.length
                  );
                } else if (e.key === "Escape") {
                  setDropdownOpen(false);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  void handleExplicitSearch();
                }
              }}
              placeholder="Search area, street, landmark, or PIN (e.g., Kamaniya Gate, Jabalpur)"
              className="w-full rounded-full border border-[#E6D5CF] bg-[#FBEAE3]/35 pl-10 pr-8 py-2 text-xs sm:text-sm text-[#2A181D] focus:outline-none focus:border-[#B52B4B]"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchTerm("");
                  setSuggestions([]);
                  setDropdownOpen(false);
                  setHasSearched(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A5B63] hover:text-[#2A181D]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleExplicitSearch()}
            disabled={searching}
            className="rounded-full border border-[#B52B4B] text-[#B52B4B] hover:bg-[#B52B4B] hover:text-white px-4 py-2 text-xs font-semibold transition inline-flex items-center gap-1.5 shrink-0"
          >
            {searching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Finding...
              </>
            ) : (
              "Search Map"
            )}
          </button>
        </div>

        {/* Autocomplete Dropdown */}
        {dropdownOpen && (searching || suggestions.length > 0 || hasSearched) && (
          <div className="mt-1.5 rounded-2xl border border-[#E6D5CF] bg-white shadow-xl overflow-hidden max-h-60 overflow-y-auto">
            {searching && suggestions.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[#6E4D55] flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B52B4B]" />
                Searching places...
              </div>
            ) : suggestions.length > 0 ? (
              suggestions.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSuggestion(item)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 border-b last:border-b-0 border-[#E6D5CF]/60 transition ${
                    idx === activeIndex
                      ? "bg-[#FBEAE3]"
                      : "hover:bg-[#FBEAE3]/50"
                  }`}
                >
                  <MapPin className="w-4 h-4 text-[#B52B4B] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#2A181D] truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#6E4D55] line-clamp-1">
                      {item.subtitle || item.displayName}
                    </p>
                  </div>
                  {item.address.pincode && (
                    <span className="shrink-0 rounded-full bg-[#FBEAE3] text-[#B52B4B] px-2 py-0.5 text-[10px] font-semibold">
                      {item.address.pincode}
                    </span>
                  )}
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-xs text-[#6E4D55]">
                No exact match found. Try adding the city or PIN code, or click directly on the map.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive Map Canvas */}
      <div className="relative w-full h-64 sm:h-72 overflow-hidden">
        <div ref={mapContainerRef} className="w-full h-full z-0" />
        <button
          type="button"
          title="Recenter to Current GPS Location"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="absolute bottom-3 right-3 z-[400] inline-flex items-center justify-center w-9 h-9 rounded-full bg-white hover:bg-[#FBEAE3] text-[#B52B4B] border border-[#E6D5CF] shadow-md transition disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Crosshair className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Status Footer */}
      <div className="px-4 py-3 bg-[#FBEAE3]/50 border-t border-[#E6D5CF] rounded-b-2xl text-xs text-[#4A2E35] flex flex-wrap items-center justify-between gap-2">
        <span className="line-clamp-2 flex-1">
          {reversing
            ? "Resolving exact pinned address & syncing form..."
            : externalSyncHint && value
              ? externalSyncHint
              : statusMsg}
        </span>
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
