import { NextResponse } from "next/server";

export interface GeocodeAddressParts {
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export interface GeocodeResultItem {
  id: string;
  title: string;
  subtitle: string;
  displayName: string;
  lat: number;
  lng: number;
  osmUrl: string;
  address: GeocodeAddressParts;
  source: "nominatim" | "photon";
}

interface CacheEntry {
  payload: unknown;
  expiresAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE = 200;
const geocodeCache = new Map<string, CacheEntry>();

const USER_AGENT = "SonaJewellersStorefront/1.0 (https://jewellerybysona.in)";

function getCached(key: string): unknown | null {
  const hit = geocodeCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    geocodeCache.delete(key);
    return null;
  }
  return hit.payload;
}

function setCached(key: string, payload: unknown) {
  if (geocodeCache.size >= MAX_CACHE) {
    const oldest = geocodeCache.keys().next().value;
    if (oldest) geocodeCache.delete(oldest);
  }
  geocodeCache.set(key, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
}

function buildOsmUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}

function parseNominatimAddress(
  addr: Record<string, string | undefined> | undefined
): GeocodeAddressParts {
  if (!addr) {
    return { street: "", landmark: "", city: "", state: "", pincode: "" };
  }
  const streetParts = [
    addr.house_number,
    addr.building || addr.amenity || addr.shop,
    addr.road || addr.pedestrian || addr.residential,
    addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.locality ||
      addr.hamlet ||
      addr.city_district,
  ]
    .map((s) => (s || "").trim())
    .filter(Boolean);

  const uniqueStreet = Array.from(new Set(streetParts)).join(", ");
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

  return {
    street: uniqueStreet,
    landmark,
    city,
    state,
    pincode,
  };
}

interface NominatimItem {
  place_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
    countrycode?: string;
  };
}

function formatNominatimResult(item: NominatimItem): GeocodeResultItem | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const address = parseNominatimAddress(item.address);
  const displayName =
    (item.display_name || "").trim() ||
    [address.street, address.city, address.state, address.pincode]
      .filter(Boolean)
      .join(", ");

  const parts = displayName.split(",").map((p) => p.trim()).filter(Boolean);
  const title = (item.name || "").trim() || parts[0] || address.city || "Pinned Location";
  const subtitle = parts.slice(1, 5).join(", ") || displayName;

  return {
    id: `nom-${item.place_id ?? `${lat.toFixed(5)}-${lng.toFixed(5)}`}`,
    title,
    subtitle,
    displayName,
    lat,
    lng,
    osmUrl: buildOsmUrl(lat, lng),
    address,
    source: "nominatim",
  };
}

function formatPhotonResult(feat: PhotonFeature): GeocodeResultItem | null {
  const coords = feat.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const p = feat.properties || {};
  const streetParts = [
    p.housenumber,
    p.street || (p.name && p.name !== p.city ? p.name : ""),
    p.locality || p.district,
  ]
    .map((s) => (s || "").trim())
    .filter(Boolean);
  const street = Array.from(new Set(streetParts)).join(", ");
  const city = (p.city || p.county || p.district || "").trim();
  const state = (p.state || "").trim();
  const pincode = (p.postcode || "").trim();
  const landmark = (p.locality || p.district || p.name || "").trim();

  const fullParts = Array.from(
    new Set(
      [p.name, p.street, p.locality, p.district, city, state, pincode, p.country]
        .map((s) => (s || "").trim())
        .filter(Boolean)
    )
  );
  const displayName = fullParts.join(", ") || `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  const title = (p.name || p.street || p.locality || city || "Location").trim();
  const subtitle = fullParts
    .filter((part) => part !== title)
    .slice(0, 4)
    .join(", ");

  return {
    id: `pho-${p.osm_id ?? `${lat.toFixed(5)}-${lng.toFixed(5)}`}`,
    title,
    subtitle: subtitle || displayName,
    displayName,
    lat,
    lng,
    osmUrl: buildOsmUrl(lat, lng),
    address: {
      street,
      landmark: landmark !== city ? landmark : "",
      city,
      state,
      pincode,
    },
    source: "photon",
  };
}

async function fetchNominatimSearch(
  q: string,
  limit: number,
  countryCodes?: string,
  biasLat?: number,
  biasLng?: number
): Promise<GeocodeResultItem[]> {
  const params = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    dedupe: "1",
    limit: String(limit),
    "accept-language": "en",
    q,
  });
  if (countryCodes) {
    params.set("countrycodes", countryCodes);
  }
  if (
    typeof biasLat === "number" &&
    typeof biasLng === "number" &&
    Number.isFinite(biasLat) &&
    Number.isFinite(biasLng)
  ) {
    const delta = 0.6;
    params.set(
      "viewbox",
      `${biasLng - delta},${biasLat + delta},${biasLng + delta},${biasLat - delta}`
    );
  }

  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?${params.toString()}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(6500),
    }
  );
  if (!res.ok) return [];
  const json = (await res.json()) as NominatimItem[];
  if (!Array.isArray(json)) return [];
  return json
    .map(formatNominatimResult)
    .filter((item): item is GeocodeResultItem => Boolean(item));
}

async function fetchPhotonSearch(
  q: string,
  limit: number,
  biasLat?: number,
  biasLng?: number
): Promise<GeocodeResultItem[]> {
  const params = new URLSearchParams({
    q,
    limit: String(limit),
    lang: "en",
  });
  if (
    typeof biasLat === "number" &&
    typeof biasLng === "number" &&
    Number.isFinite(biasLat) &&
    Number.isFinite(biasLng)
  ) {
    params.set("lat", biasLat.toFixed(5));
    params.set("lon", biasLng.toFixed(5));
  }

  const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { features?: PhotonFeature[] };
  if (!Array.isArray(json?.features)) return [];

  // Prioritize Indian results; exclude non-Indian false positives if Indian results exist
  const formatted = json.features
    .map((f) => ({
      item: formatPhotonResult(f),
      cc: (f.properties?.countrycode || "").toUpperCase(),
    }))
    .filter(
      (entry): entry is { item: GeocodeResultItem; cc: string } =>
        Boolean(entry.item)
    );

  const indiaOnly = formatted
    .filter((e) => e.cc === "IN")
    .map((e) => e.item);
  if (indiaOnly.length > 0) return indiaOnly;
  return formatted.map((e) => e.item);
}

function tokenizeQuery(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function scoreResult(item: GeocodeResultItem, tokens: string[]): number {
  const haystack = item.displayName.toLowerCase();
  const titleLower = item.title.toLowerCase();
  const cityLower = item.address.city.toLowerCase();
  const pinLower = item.address.pincode.toLowerCase();

  let score = item.source === "nominatim" ? 4 : 0;
  let matchedCount = 0;

  for (const tok of tokens) {
    if (haystack.includes(tok)) {
      matchedCount += 1;
      score += 10;
      if (titleLower.includes(tok)) score += 6;
      if (cityLower.includes(tok)) score += 12;
      if (pinLower === tok) score += 20;
    } else {
      // Penalize missing meaningful tokens (like missing city name)
      score -= tok.length >= 4 ? 8 : 3;
    }
  }

  // Bonus when every token matched
  if (tokens.length > 0 && matchedCount === tokens.length) {
    score += 25;
  }

  return score;
}

function buildFallbackSubqueries(q: string): string[] {
  const out: string[] = [];
  const commaParts = q
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (commaParts.length >= 2) {
    for (let i = 1; i < commaParts.length; i++) {
      const sub = commaParts.slice(i).join(", ");
      if (sub.length >= 3) out.push(sub);
    }
  }
  const words = q.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 3) {
    out.push(words.slice(1).join(" "));
    out.push(words.slice(-2).join(" "));
  }
  if (words.length >= 2) {
    const last = words[words.length - 1];
    if (last.length >= 3) out.push(last);
  }
  return Array.from(new Set(out)).filter((s) => s.toLowerCase() !== q.toLowerCase());
}

function deduplicateResults(items: GeocodeResultItem[], max = 7): GeocodeResultItem[] {
  const out: GeocodeResultItem[] = [];
  for (const item of items) {
    const duplicate = out.some(
      (existing) =>
        Math.abs(existing.lat - item.lat) < 0.0012 &&
        Math.abs(existing.lng - item.lng) < 0.0012
    );
    if (!duplicate) {
      out.push(item);
    }
    if (out.length >= max) break;
  }
  return out;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = (searchParams.get("mode") || "search").trim().toLowerCase();

  if (mode === "reverse") {
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: "Valid lat and lng are required" },
        { status: 400 }
      );
    }

    const cacheKey = `rev:${lat.toFixed(5)}:${lng.toFixed(5)}`;
    const cached = getCached(cacheKey);
    if (cached) return NextResponse.json(cached);

    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`,
        {
          headers: {
            "User-Agent": USER_AGENT,
            Accept: "application/json",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        }
      );

      if (nomRes.ok) {
        const raw = (await nomRes.json()) as NominatimItem;
        const formatted = formatNominatimResult({
          ...raw,
          lat: String(lat),
          lon: String(lng),
        });
        if (formatted) {
          setCached(cacheKey, formatted);
          return NextResponse.json(formatted);
        }
      }
    } catch {
      // Fall through to Photon reverse
    }

    try {
      const phoRes = await fetch(
        `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=en`,
        {
          headers: {
            "User-Agent": USER_AGENT,
            Accept: "application/json",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        }
      );
      if (phoRes.ok) {
        const json = (await phoRes.json()) as { features?: PhotonFeature[] };
        const first = json.features?.[0]
          ? formatPhotonResult(json.features[0])
          : null;
        if (first) {
          const exact = {
            ...first,
            lat,
            lng,
            osmUrl: buildOsmUrl(lat, lng),
          };
          setCached(cacheKey, exact);
          return NextResponse.json(exact);
        }
      }
    } catch {
      // Fall through to coordinate fallback
    }

    const fallback: GeocodeResultItem = {
      id: `coord-${lat.toFixed(5)}-${lng.toFixed(5)}`,
      title: "Pinned Delivery Location",
      subtitle: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      displayName: `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      lat,
      lng,
      osmUrl: buildOsmUrl(lat, lng),
      address: { street: "", landmark: "", city: "", state: "", pincode: "" },
      source: "nominatim",
    };
    return NextResponse.json(fallback);
  }

  // Forward search mode
  const q = (searchParams.get("q") || "").trim();
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 6, 1), 10);
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");
  const biasLat = rawLat !== null ? Number(rawLat) : undefined;
  const biasLng = rawLng !== null ? Number(rawLng) : undefined;

  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const cacheKey = `src:${q.toLowerCase()}:${biasLat?.toFixed(2) ?? ""}:${biasLng?.toFixed(2) ?? ""}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return NextResponse.json(cached);

  const isIndianPin = /^\d{6}$/.test(q);
  const effectiveQuery = isIndianPin ? `${q}, India` : q;
  const queryTokens = tokenizeQuery(q);

  const [nomIndiaSettled, photonSettled] = await Promise.allSettled([
    fetchNominatimSearch(effectiveQuery, limit, "in", biasLat, biasLng),
    fetchPhotonSearch(effectiveQuery, limit, biasLat, biasLng),
  ]);

  let nomResults =
    nomIndiaSettled.status === "fulfilled" ? nomIndiaSettled.value : [];
  const photonResults =
    photonSettled.status === "fulfilled" ? photonSettled.value : [];

  // Score current matches; if none match the key tokens well (e.g., typo in street + valid city),
  // also query progressive sub-phrases (like city/PIN) so we never jump to the wrong state.
  let combined = deduplicateResults([...nomResults, ...photonResults], limit * 2);
  const bestScore =
    combined.length > 0
      ? Math.max(...combined.map((r) => scoreResult(r, queryTokens)))
      : -Infinity;

  if (combined.length === 0 || (queryTokens.length >= 2 && bestScore < 15)) {
    const subqueries = buildFallbackSubqueries(q).slice(0, 2);
    for (const sub of subqueries) {
      const [subNom, subPho] = await Promise.allSettled([
        fetchNominatimSearch(sub, limit, "in", biasLat, biasLng),
        fetchPhotonSearch(sub, limit, biasLat, biasLng),
      ]);
      const extraNom = subNom.status === "fulfilled" ? subNom.value : [];
      const extraPho = subPho.status === "fulfilled" ? subPho.value : [];
      combined = deduplicateResults(
        [...combined, ...extraNom, ...extraPho],
        limit * 2
      );
    }
  }

  // If still empty, try global Nominatim
  if (combined.length === 0) {
    try {
      nomResults = await fetchNominatimSearch(
        effectiveQuery,
        limit,
        undefined,
        biasLat,
        biasLng
      );
      combined = deduplicateResults(nomResults, limit);
    } catch {
      combined = [];
    }
  }

  // Rank by relevance score against original query tokens
  combined.sort(
    (a, b) => scoreResult(b, queryTokens) - scoreResult(a, queryTokens)
  );
  const results = combined.slice(0, limit);
  const payload = { results };
  if (results.length > 0) {
    setCached(cacheKey, payload);
  }
  return NextResponse.json(payload);
}
