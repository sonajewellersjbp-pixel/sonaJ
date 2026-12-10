import crypto from "node:crypto";

export interface GoogleDriveUploadResult {
  fileId: string;
  name: string;
  mimeType: string;
  imageUrl: string;
  thumbnailUrl: string;
  webViewLink: string;
}

interface OAuthDriveConfig {
  mode: "oauth2";
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  folderId?: string;
}

interface ServiceAccountDriveConfig {
  mode: "service_account";
  clientEmail: string;
  privateKey: string;
  folderId?: string;
}

type DriveAuthConfig = OAuthDriveConfig | ServiceAccountDriveConfig;

function normalizePrivateKey(rawKey?: string): string {
  if (!rawKey) return "";
  let key = rawKey.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  return key.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
}

function getDriveAuthConfig(): DriveAuthConfig | null {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined;

  const clientId = (
    process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
  )?.trim();
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim();

  if (clientId && clientSecret && refreshToken) {
    return {
      mode: "oauth2",
      clientId,
      clientSecret,
      refreshToken,
      folderId,
    };
  }

  const rawServiceJson = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawServiceJson) {
    try {
      const parsed = JSON.parse(rawServiceJson);
      const clientEmail = String(parsed?.client_email || "").trim();
      const privateKey = normalizePrivateKey(String(parsed?.private_key || ""));
      if (clientEmail && privateKey) {
        return {
          mode: "service_account",
          clientEmail,
          privateKey,
          folderId,
        };
      }
    } catch {
      // ignore invalid JSON and fall through
    }
  }

  const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(process.env.GOOGLE_DRIVE_PRIVATE_KEY);
  if (clientEmail && privateKey) {
    return {
      mode: "service_account",
      clientEmail,
      privateKey,
      folderId,
    };
  }

  return null;
}

export function isGoogleDriveConfigured(): boolean {
  return getDriveAuthConfig() !== null;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function getAccessToken(config: DriveAuthConfig): Promise<string> {
  if (config.mode === "oauth2") {
    const body = new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token",
    });

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(
        tokenJson.error_description ||
          tokenJson.error ||
          `Google OAuth2 token refresh failed (${tokenRes.status})`
      );
    }

    return tokenJson.access_token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: config.clientEmail,
      scope: "https://www.googleapis.com/auth/drive.file",
      aud: "https://oauth2.googleapis.com/token",
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(config.privateKey));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
  });

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description ||
        tokenJson.error ||
        `Google Service Account token request failed (${tokenRes.status})`
    );
  }

  return tokenJson.access_token;
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || `sona-jewellery-${Date.now()}.jpg`;
}

/**
 * Uploads an image buffer to the admin's Google Drive using Google Drive API v3,
 * marks it publicly readable (`anyone` -> `reader`), and returns direct display URLs.
 *
 * If `accessToken` is provided (from the Admin's Google Sign-In session), no server
 * refresh token is required. Otherwise falls back to server env credentials.
 */
export async function uploadImageToGoogleDrive(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  accessToken?: string;
}): Promise<GoogleDriveUploadResult> {
  const directToken = params.accessToken?.trim();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined;

  let accessToken = directToken || "";
  let targetFolderId = folderId;

  if (!accessToken) {
    const config = getDriveAuthConfig();
    if (!config) {
      throw new Error(
        "No Google Drive credentials available. Pass the signed-in Admin Google access token (X-Google-Access-Token) or configure Google Drive credentials in .env.local."
      );
    }
    accessToken = await getAccessToken(config);
    targetFolderId = config.folderId;
  }

  const safeName = sanitizeFileName(params.fileName);

  const metadata: { name: string; parents?: string[] } = {
    name: safeName,
  };
  if (targetFolderId) {
    metadata.parents = [targetFolderId];
  }

  const boundary = `sona_drive_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
  const metadataPart = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${params.mimeType}\r\n\r\n`,
    "utf8"
  );
  const closingPart = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const multipartBody = Buffer.concat([metadataPart, params.buffer, closingPart]);

  const uploadRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,webViewLink,webContentLink,thumbnailLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(multipartBody.length),
      },
      body: multipartBody,
    }
  );

  const uploadJson = (await uploadRes.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    mimeType?: string;
    webViewLink?: string;
    error?: { message?: string };
  };

  if (!uploadRes.ok || !uploadJson.id) {
    const err = new Error(
      uploadJson.error?.message ||
        `Google Drive upload failed with status ${uploadRes.status}`
    ) as Error & { status?: number };
    err.status = uploadRes.status;
    throw err;
  }

  const fileId = uploadJson.id;

  // Allow storefront customers and mobile admin app to view the image directly
  const permRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: "reader",
        type: "anyone",
      }),
    }
  );

  if (!permRes.ok) {
    const permErr = (await permRes.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(
      permErr.error?.message ||
        `Uploaded to Drive (${fileId}), but failed to make image public (${permRes.status})`
    );
  }

  return {
    fileId,
    name: uploadJson.name || safeName,
    mimeType: uploadJson.mimeType || params.mimeType,
    imageUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
    webViewLink:
      uploadJson.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
  };
}
