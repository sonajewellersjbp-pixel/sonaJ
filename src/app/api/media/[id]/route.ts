import { NextResponse } from "next/server";

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_ENTRIES = 60;

interface CachedImage {
  data: ArrayBuffer;
  contentType: string;
  expiresAt: number;
}

const imageCache = new Map<string, CachedImage>();

function setCachedImage(id: string, entry: CachedImage) {
  if (imageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(id, entry);
}

async function fetchFromCandidate(
  url: string
): Promise<{ data: ArrayBuffer; contentType: string } | null> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SonaJewellers/1.0)",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      cache: "no-store",
    });

    if (!res.ok) return null;

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) {
      return null;
    }

    const data = await res.arrayBuffer();
    if (data.byteLength === 0) return null;

    return { data, contentType };
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cleanId = (id || "").trim();

  if (!DRIVE_ID_REGEX.test(cleanId)) {
    return NextResponse.json({ error: "Invalid image identifier" }, { status: 400 });
  }

  const cached = imageCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return new NextResponse(cached.data, {
      status: 200,
      headers: {
        "Content-Type": cached.contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const candidates = [
    `https://drive.google.com/thumbnail?id=${encodeURIComponent(cleanId)}&sz=w1600`,
    `https://lh3.googleusercontent.com/d/${encodeURIComponent(cleanId)}`,
    `https://drive.google.com/uc?export=view&id=${encodeURIComponent(cleanId)}`,
  ];

  for (const url of candidates) {
    const fetched = await fetchFromCandidate(url);
    if (fetched) {
      setCachedImage(cleanId, {
        data: fetched.data,
        contentType: fetched.contentType,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return new NextResponse(fetched.data, {
        status: 200,
        headers: {
          "Content-Type": fetched.contentType,
          "Cache-Control":
            "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  return NextResponse.json({ error: "Image not available" }, { status: 404 });
}
