import { verifyAdminRequest } from "@/lib/firebase-admin";
import {
  isGoogleDriveConfigured,
  uploadImageToGoogleDrive,
} from "@/lib/google-drive";
import { corsJson, corsOptionsResponse } from "@/lib/mailer";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

function inferMimeType(fileName: string, providedMime?: string): string {
  const clean = (providedMime || "").trim().toLowerCase();
  if (ALLOWED_MIME_TYPES.has(clean)) {
    return clean === "image/jpg" ? "image/jpeg" : clean;
  }

  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".gif")) return "image/gif";
  if (lowerName.endsWith(".heic")) return "image/heic";
  if (lowerName.endsWith(".heif")) return "image/heif";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  return clean || "image/jpeg";
}

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: Request) {
  try {
    const authCheck = await verifyAdminRequest(request);
    if (!authCheck.authorized) {
      return corsJson(
        { success: false, error: authCheck.error || "Unauthorized" },
        { status: authCheck.status || 401 }
      );
    }

    const headerDriveToken =
      request.headers.get("x-google-access-token")?.trim() || "";

    const contentType = request.headers.get("content-type") || "";
    let buffer: Buffer;
    let fileName: string;
    let mimeType: string;
    let driveAccessToken = headerDriveToken;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const entry = formData.get("file") ?? formData.get("image");
      const productId = String(formData.get("productId") || "").trim();
      if (!driveAccessToken) {
        driveAccessToken = String(
          formData.get("driveAccessToken") || ""
        ).trim();
      }

      if (
        !entry ||
        typeof entry === "string" ||
        typeof entry.arrayBuffer !== "function"
      ) {
        return corsJson(
          { success: false, error: "Image file field ('file') is required." },
          { status: 400 }
        );
      }

      const rawName = entry.name || `sona-product-${Date.now()}.jpg`;
      fileName = productId ? `${productId}-${rawName}` : rawName;
      mimeType = inferMimeType(rawName, entry.type);
      buffer = Buffer.from(await entry.arrayBuffer());
    } else if (contentType.includes("application/json")) {
      const body = (await request.json()) as {
        base64?: string;
        fileName?: string;
        mimeType?: string;
        productId?: string;
        driveAccessToken?: string;
      };
      if (!driveAccessToken && body.driveAccessToken) {
        driveAccessToken = body.driveAccessToken.trim();
      }
      if (!body.base64) {
        return corsJson(
          { success: false, error: "base64 image payload is required." },
          { status: 400 }
        );
      }

      const cleanBase64 = body.base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
      const rawName = body.fileName || `sona-product-${Date.now()}.jpg`;
      fileName = body.productId ? `${body.productId}-${rawName}` : rawName;
      mimeType = inferMimeType(rawName, body.mimeType);
      buffer = Buffer.from(cleanBase64, "base64");
    } else {
      return corsJson(
        {
          success: false,
          error: "Use multipart/form-data (file) or application/json (base64).",
        },
        { status: 415 }
      );
    }

    if (!driveAccessToken && !isGoogleDriveConfigured()) {
      return corsJson(
        {
          success: false,
          error:
            "Missing Google Drive access token. Sign in with Google (Drive permission) in the Admin app or configure optional server Drive credentials.",
        },
        { status: 503 }
      );
    }

    if (buffer.length === 0) {
      return corsJson(
        { success: false, error: "Uploaded image file is empty." },
        { status: 400 }
      );
    }

    if (buffer.length > MAX_FILE_BYTES) {
      return corsJson(
        { success: false, error: "Image size exceeds the 10 MB limit." },
        { status: 413 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return corsJson(
        { success: false, error: `Unsupported image type: ${mimeType}` },
        { status: 400 }
      );
    }

    const uploaded = await uploadImageToGoogleDrive({
      buffer,
      fileName,
      mimeType,
      accessToken: driveAccessToken || undefined,
    });

    return corsJson({
      success: true,
      ...uploaded,
    });
  } catch (error) {
    console.error("Google Drive image upload error:", error);
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status?: unknown }).status === "number"
        ? (error as { status: number }).status
        : 500;
    return corsJson(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to upload image to Google Drive.",
      },
      { status: status === 401 ? 401 : 500 }
    );
  }
}
