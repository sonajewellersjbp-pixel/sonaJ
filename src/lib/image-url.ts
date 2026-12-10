const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;

/**
 * Extracts a Google Drive file ID from common Drive / Googleusercontent URL formats:
 * - https://lh3.googleusercontent.com/d/<id>
 * - https://drive.google.com/file/d/<id>/view
 * - https://drive.google.com/open?id=<id>
 * - https://drive.google.com/uc?id=<id>&export=view
 * - https://drive.google.com/thumbnail?id=<id>&sz=w1600
 * - https://drive.usercontent.google.com/download?id=<id>
 */
export function extractGoogleDriveFileId(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith("/")) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (host.endsWith("googleusercontent.com")) {
      // Match /d/<fileId> (Drive image URLs); ignore /a/<avatar> Google profile photos
      const match = parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,120})(?:[=/]|$)/);
      if (match?.[1] && DRIVE_ID_REGEX.test(match[1])) {
        return match[1];
      }
      return null;
    }

    if (host === "drive.google.com" || host === "drive.usercontent.google.com") {
      const idParam = parsed.searchParams.get("id")?.trim();
      if (idParam && DRIVE_ID_REGEX.test(idParam)) {
        return idParam;
      }

      const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})(?:\/|$)/);
      if (pathMatch?.[1] && DRIVE_ID_REGEX.test(pathMatch[1])) {
        return pathMatch[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export const FALLBACK_PRODUCT_IMAGE = "/images/cat-kundan-necklace.jpg";

/**
 * Converts Google Drive image URLs into our same-origin `/api/media/<id>` endpoint
 * so browsers never fail due to cross-origin rate limits, referer blocking, or ORB.
 */
export function resolveImageUrl(rawUrl?: string | null): string {
  if (!rawUrl || !rawUrl.trim()) {
    return FALLBACK_PRODUCT_IMAGE;
  }
  const trimmed = rawUrl.trim();
  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `/api/media/${encodeURIComponent(driveId)}`;
  }
  return trimmed;
}
