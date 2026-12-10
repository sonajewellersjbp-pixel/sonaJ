import { createSign, createVerify } from "node:crypto";

let warnedInvalidCredentials = false;

interface ServiceAccountCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

interface CachedAccessToken {
  cacheKey: string;
  accessToken: string;
  expiresAtMs: number;
}

interface CachedPublicCerts {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let cachedToken: CachedAccessToken | null = null;
let cachedCerts: CachedPublicCerts | null = null;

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

function isPemPrivateKey(key: string): boolean {
  return (
    key.includes("-----BEGIN") &&
    key.includes("PRIVATE KEY-----") &&
    key.includes("-----END")
  );
}

function warnInvalidAdminCredsOnce(reason: string) {
  if (warnedInvalidCredentials) return;
  warnedInvalidCredentials = true;
  console.warn(
    `[Firebase Admin] Skipping initialization (${reason}). ` +
      "Set valid service account credentials (client_email ending in .iam.gserviceaccount.com and PEM private_key) from Firebase Console -> Project Settings -> Service Accounts."
  );
}

/**
 * Resolves Firebase service account credentials from environment variables
 * without relying on the heavy/Turbopack-problematic `firebase-admin` package.
 */
export function getServiceAccountCredentials(): ServiceAccountCredentials | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const projectId = String(
        parsed.project_id ||
          process.env.FIREBASE_PROJECT_ID ||
          process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
          ""
      ).trim();
      const clientEmail = String(parsed.client_email || "").trim();
      const privateKey = normalizePrivateKey(String(parsed.private_key || ""));
      if (!projectId || !clientEmail || !isPemPrivateKey(privateKey)) {
        warnInvalidAdminCredsOnce("incomplete FIREBASE_SERVICE_ACCOUNT_JSON");
        return null;
      }
      return { projectId, clientEmail, privateKey };
    } catch (error) {
      warnInvalidAdminCredsOnce(
        error instanceof Error ? error.message : "invalid FIREBASE_SERVICE_ACCOUNT_JSON"
      );
      return null;
    }
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  )?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  if (!isPemPrivateKey(privateKey)) {
    warnInvalidAdminCredsOnce(
      "FIREBASE_PRIVATE_KEY is not a valid PEM private key (expected '-----BEGIN PRIVATE KEY-----...')"
    );
    return null;
  }

  return { projectId, clientEmail, privateKey };
}

/** Backward-compatible check helper used by server callers. */
export function getFirebaseAdminApp(): ServiceAccountCredentials | null {
  return getServiceAccountCredentials();
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  return Buffer.from(
    pad === 0 ? normalized : normalized + "=".repeat(4 - pad),
    "base64"
  );
}

async function getGoogleAccessToken(
  creds: ServiceAccountCredentials
): Promise<string> {
  const cacheKey = `${creds.projectId}:${creds.clientEmail}`;
  const now = Date.now();
  if (
    cachedToken &&
    cachedToken.cacheKey === cacheKey &&
    cachedToken.expiresAtMs > now + 60_000
  ) {
    return cachedToken.accessToken;
  }

  const iat = Math.floor(now / 1000);
  const exp = iat + 3600;
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: [
        "https://www.googleapis.com/auth/datastore",
        "https://www.googleapis.com/auth/firebase.messaging",
      ].join(" "),
      aud: "https://oauth2.googleapis.com/token",
      exp,
      iat,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.privateKey));

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${signingInput}.${signature}`,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google OAuth token failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) {
    throw new Error("Google OAuth response missing access_token");
  }

  cachedToken = {
    cacheKey,
    accessToken: data.access_token,
    expiresAtMs: now + (Number(data.expires_in || 3600) * 1000),
  };

  return data.access_token;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function decodeFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return val.doubleValue;
  if ("timestampValue" in val) return val.timestampValue;
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ("mapValue" in val) {
    return decodeFirestoreFields(val.mapValue.fields);
  }
  return undefined;
}

function decodeFirestoreFields(
  fields?: Record<string, FirestoreValue>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

async function firestoreGetDoc(
  creds: ServiceAccountCredentials,
  accessToken: string,
  docPath: string
): Promise<Record<string, unknown> | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    creds.projectId
  )}/databases/(default)/documents/${docPath}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) return null;

  const data = (await res.json()) as { fields?: Record<string, FirestoreValue> };
  return decodeFirestoreFields(data.fields);
}

async function firestoreQueryAdmins(
  creds: ServiceAccountCredentials,
  accessToken: string
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    creds.projectId
  )}/databases/(default)/documents:runQuery`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "users" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "isAdmin" },
            op: "EQUAL",
            value: { booleanValue: true },
          },
        },
      },
    }),
  });

  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;

  const docs: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const row of rows) {
    const fullName = row.document?.name;
    if (!fullName) continue;
    const id = fullName.split("/").pop() || "";
    if (!id) continue;
    docs.push({
      id,
      data: decodeFirestoreFields(row.document?.fields),
    });
  }
  return docs;
}

async function firestoreRemoveArrayValues(
  creds: ServiceAccountCredentials,
  accessToken: string,
  docPath: string,
  fieldPath: string,
  valuesToRemove: string[]
): Promise<void> {
  if (valuesToRemove.length === 0) return;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    creds.projectId
  )}/databases/(default)/documents:commit`;

  const fullDocName = `projects/${creds.projectId}/databases/(default)/documents/${docPath}`;
  await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      writes: [
        {
          transform: {
            document: fullDocName,
            fieldTransforms: [
              {
                fieldPath,
                removeAllFromArray: {
                  values: valuesToRemove.map((v) => ({ stringValue: v })),
                },
              },
            ],
          },
        },
      ],
    }),
  }).catch(() => {});
}

export async function fetchSitemapProductsAdmin(): Promise<
  Array<{ id: string; updatedAt?: string; createdAt?: string; images?: string[] }>
> {
  const creds = getServiceAccountCredentials();
  if (!creds) return [];
  try {
    const accessToken = await getGoogleAccessToken(creds);
    const items: Array<{
      id: string;
      updatedAt?: string;
      createdAt?: string;
      images?: string[];
    }> = [];
    let pageToken = "";

    do {
      const url = new URL(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          creds.projectId
        )}/databases/(default)/documents/products`
      );
      url.searchParams.set("pageSize", "300");
      if (pageToken) url.searchParams.set("pageToken", pageToken);

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!res.ok) break;
      const json = (await res.json()) as {
        documents?: Array<{
          name?: string;
          fields?: Record<string, FirestoreValue>;
        }>;
        nextPageToken?: string;
      };
      for (const docItem of json.documents || []) {
        const docId = docItem.name?.split("/").pop() || "";
        const data = decodeFirestoreFields(docItem.fields);
        const productId = String(data.id || docId).trim();
        if (!productId) continue;
        items.push({
          id: productId,
          updatedAt:
            typeof data.updatedAt === "string" ? data.updatedAt : undefined,
          createdAt:
            typeof data.createdAt === "string" ? data.createdAt : undefined,
          images: Array.isArray(data.images)
            ? data.images.map((x) => String(x))
            : undefined,
        });
      }
      pageToken = json.nextPageToken || "";
    } while (pageToken);

    return items;
  } catch {
    return [];
  }
}

export interface ResolvedUserContact {
  displayName: string;
  email: string;
  phone: string;
}

/**
 * Resolves customer contact info from `users/{userId}` via Firestore REST.
 */
export async function resolveUserContactById(
  userId?: string
): Promise<ResolvedUserContact | null> {
  if (!userId || userId === "guest") return null;
  const creds = getServiceAccountCredentials();
  if (!creds) return null;

  try {
    const accessToken = await getGoogleAccessToken(creds);
    const data = await firestoreGetDoc(
      creds,
      accessToken,
      `users/${encodeURIComponent(userId)}`
    );
    if (!data) return null;
    return {
      displayName: String(data.displayName || "").trim(),
      email: String(data.email || "").trim(),
      phone: String(data.phone || data.mobile || "").trim(),
    };
  } catch {
    return null;
  }
}

/**
 * Collects admin email recipients from `ADMIN_EMAIL` env, Firestore `isAdmin == true` users,
 * and falls back to `SMTP_USER` when no explicit admin address is set.
 */
export async function getAdminNotificationEmails(): Promise<string[]> {
  const emailSet = new Set<string>();

  const envAdmin = process.env.ADMIN_EMAIL;
  if (envAdmin) {
    for (const part of envAdmin.split(",")) {
      const clean = part.trim();
      if (clean) emailSet.add(clean);
    }
  }

  const creds = getServiceAccountCredentials();
  if (creds) {
    try {
      const accessToken = await getGoogleAccessToken(creds);
      const admins = await firestoreQueryAdmins(creds, accessToken);
      for (const docSnap of admins) {
        const email = String(docSnap.data.email || "").trim();
        if (email) emailSet.add(email);
      }
    } catch {
      // ignore Firestore lookup failure
    }
  }

  if (emailSet.size === 0 && process.env.SMTP_USER?.trim()) {
    emailSet.add(process.env.SMTP_USER.trim());
  }

  return Array.from(emailSet);
}

export interface AdminFcmPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  simLabel?: string;
}

export interface AdminFcmResult {
  sent: boolean;
  mode:
    | "multicast-tokens"
    | "topic-sona_admins"
    | "disabled-in-settings"
    | "missing-firebase-admin-credentials"
    | "error";
  deliveredCount: number;
  error?: string;
}

async function sendFcmV1Message(
  creds: ServiceAccountCredentials,
  accessToken: string,
  target: { token: string } | { topic: string },
  title: string,
  body: string,
  data: Record<string, string>
): Promise<{ ok: boolean; errorCode?: string; errorMessage?: string }> {
  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    creds.projectId
  )}/messages:send`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        ...target,
        notification: { title, body },
        data,
        android: {
          priority: "HIGH",
          notification: {
            channel_id: "sona_admin_alerts",
            sound: "default",
          },
        },
      },
    }),
  });

  if (res.ok) {
    return { ok: true };
  }

  let errorCode = `HTTP_${res.status}`;
  let errorMessage = `FCM HTTP ${res.status}`;
  try {
    const errJson = (await res.json()) as {
      error?: {
        message?: string;
        details?: Array<{ errorCode?: string }>;
      };
    };
    errorMessage = errJson.error?.message || errorMessage;
    const fcmErr = errJson.error?.details?.find((d) => d.errorCode)?.errorCode;
    if (fcmErr) errorCode = fcmErr;
  } catch {
    // ignore parse failure
  }
  return { ok: false, errorCode, errorMessage };
}

/**
 * Sends a high-priority FCM HTTP v1 push notification to all admin device tokens
 * stored on `users` (`isAdmin == true`), falling back to the `sona_admins` topic.
 * Respects notification toggles in `settings/storefront`.
 */
export async function sendAdminFcmNotification(
  payload: AdminFcmPayload
): Promise<AdminFcmResult> {
  const creds = getServiceAccountCredentials();
  if (!creds) {
    console.info(
      `[Sona FCM - Admin Credentials Not Set] ${payload.simLabel || "Admin Alert"}: ${payload.title} — ${payload.body}`
    );
    return {
      sent: false,
      mode: "missing-firebase-admin-credentials",
      deliveredCount: 0,
    };
  }

  try {
    const accessToken = await getGoogleAccessToken(creds);
    const eventType = payload.data?.type || "";

    try {
      const s = await firestoreGetDoc(creds, accessToken, "settings/storefront");
      if (s) {
        if (eventType === "new_order" && s.notifyOnNewOrder === false) {
          return {
            sent: false,
            mode: "disabled-in-settings",
            deliveredCount: 0,
          };
        }
        if (eventType === "user_login" && s.notifyOnUserSignIn === false) {
          return {
            sent: false,
            mode: "disabled-in-settings",
            deliveredCount: 0,
          };
        }
        if (eventType === "order_cancelled" && s.notifyOnOrderCancel === false) {
          return {
            sent: false,
            mode: "disabled-in-settings",
            deliveredCount: 0,
          };
        }
      }
    } catch {
      // Proceed if settings lookup fails
    }

    const tokenOwners = new Map<string, string[]>();
    const admins = await firestoreQueryAdmins(creds, accessToken);

    for (const docSnap of admins) {
      const tokens = docSnap.data.fcmTokens;
      if (Array.isArray(tokens)) {
        for (const t of tokens) {
          if (typeof t === "string" && t.trim().length > 0) {
            const clean = t.trim();
            const owners = tokenOwners.get(clean) || [];
            owners.push(docSnap.id);
            tokenOwners.set(clean, owners);
          }
        }
      }
    }

    const stringData: Record<string, string> = {
      timestamp: new Date().toISOString(),
    };
    if (payload.data) {
      for (const [k, v] of Object.entries(payload.data)) {
        stringData[k] = String(v ?? "");
      }
    }

    const tokens = Array.from(tokenOwners.keys());
    if (tokens.length > 0) {
      const results = await Promise.all(
        tokens.map((token) =>
          sendFcmV1Message(
            creds,
            accessToken,
            { token },
            payload.title,
            payload.body,
            stringData
          )
        )
      );

      let successCount = 0;
      const badTokensByUid = new Map<string, string[]>();

      results.forEach((resp, idx) => {
        if (resp.ok) {
          successCount += 1;
          return;
        }
        if (
          resp.errorCode === "UNREGISTERED" ||
          resp.errorCode === "INVALID_ARGUMENT"
        ) {
          const badToken = tokens[idx];
          for (const uid of tokenOwners.get(badToken) || []) {
            const arr = badTokensByUid.get(uid) || [];
            arr.push(badToken);
            badTokensByUid.set(uid, arr);
          }
        }
      });

      if (badTokensByUid.size > 0) {
        await Promise.all(
          Array.from(badTokensByUid.entries()).map(([uid, badTokens]) =>
            firestoreRemoveArrayValues(
              creds,
              accessToken,
              `users/${encodeURIComponent(uid)}`,
              "fcmTokens",
              badTokens
            )
          )
        );
      }

      if (successCount > 0) {
        return {
          sent: true,
          mode: "multicast-tokens",
          deliveredCount: successCount,
        };
      }
    }

    const topicRes = await sendFcmV1Message(
      creds,
      accessToken,
      { topic: "sona_admins" },
      payload.title,
      payload.body,
      stringData
    );
    if (!topicRes.ok) {
      return {
        sent: false,
        mode: "error",
        deliveredCount: 0,
        error: topicRes.errorMessage || topicRes.errorCode || "FCM topic send failed",
      };
    }

    return {
      sent: true,
      mode: "topic-sona_admins",
      deliveredCount: 1,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to send FCM notification";
    console.error(
      `FCM admin notification error (${payload.simLabel || "alert"}):`,
      error
    );
    return {
      sent: false,
      mode: "error",
      deliveredCount: 0,
      error: message,
    };
  }
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now + 30_000) {
    return cachedCerts.certs;
  }

  const res = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!res.ok) {
    throw new Error(`Could not fetch Google public certs (${res.status})`);
  }

  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await res.json()) as Record<string, string>;

  cachedCerts = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<{ uid: string }> {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Firebase ID token.");
  }

  const [rawHeader, rawPayload, rawSignature] = parts;
  const header = JSON.parse(base64UrlDecode(rawHeader).toString("utf8")) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlDecode(rawPayload).toString("utf8")) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
  };

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Firebase ID token header.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error("Firebase ID token has expired.");
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error("Firebase ID token issued-at timestamp is invalid.");
  }
  if (payload.aud !== projectId) {
    throw new Error("Firebase ID token audience mismatch.");
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error("Firebase ID token issuer mismatch.");
  }
  if (!payload.sub || payload.sub.length > 128) {
    throw new Error("Firebase ID token missing subject.");
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error("No matching Google signing certificate for token kid.");
  }

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${rawHeader}.${rawPayload}`);
  verifier.end();
  const validSig = verifier.verify(certPem, base64UrlDecode(rawSignature));
  if (!validSig) {
    throw new Error("Invalid Firebase ID token signature.");
  }

  return { uid: payload.sub };
}

export interface AdminAuthCheckResult {
  authorized: boolean;
  uid?: string;
  status?: number;
  error?: string;
}

/**
 * Verifies a Firebase ID token from `Authorization: Bearer <token>` and ensures
 * the caller has `isAdmin: true` in Firestore `users/{uid}`.
 */
export async function verifyAdminRequest(
  request: Request
): Promise<AdminAuthCheckResult> {
  const creds = getServiceAccountCredentials();
  if (!creds) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[Firebase Admin] Skipping bearer token check in non-production because Firebase Admin SDK credentials are not configured."
      );
      return { authorized: true };
    }
    return {
      authorized: false,
      status: 503,
      error: "Firebase Admin SDK is not configured on server.",
    };
  }

  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    return {
      authorized: false,
      status: 401,
      error: "Missing Authorization Bearer token.",
    };
  }

  try {
    const decoded = await verifyFirebaseIdToken(idToken, creds.projectId);
    const accessToken = await getGoogleAccessToken(creds);
    const userDoc = await firestoreGetDoc(
      creds,
      accessToken,
      `users/${encodeURIComponent(decoded.uid)}`
    );

    if (!userDoc || userDoc.isAdmin !== true) {
      return {
        authorized: false,
        status: 403,
        error: "Forbidden: Admin privileges required.",
      };
    }

    return { authorized: true, uid: decoded.uid };
  } catch (error) {
    return {
      authorized: false,
      status: 401,
      error:
        error instanceof Error ? error.message : "Invalid authentication token.",
    };
  }
}
