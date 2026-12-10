import { cert, getApps, initializeApp, App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

let warnedInvalidCredentials = false;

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
 * Returns the initialized Firebase Admin SDK app when valid server credentials exist,
 * or null in local preview setups without valid service account keys.
 */
export function getFirebaseAdminApp(): App | null {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (typeof parsed?.private_key === "string") {
        parsed.private_key = normalizePrivateKey(parsed.private_key);
      }
      return initializeApp({
        credential: cert(parsed),
      });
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

  try {
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  } catch (error) {
    warnInvalidAdminCredsOnce(
      error instanceof Error ? error.message : "failed to parse service account credentials"
    );
    return null;
  }
}

export interface ResolvedUserContact {
  displayName: string;
  email: string;
  phone: string;
}

/**
 * Resolves customer contact info from `users/{userId}` when Firebase Admin is configured.
 */
export async function resolveUserContactById(
  userId?: string
): Promise<ResolvedUserContact | null> {
  if (!userId || userId === "guest") return null;
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) return null;

  try {
    const snap = await getFirestore(adminApp).collection("users").doc(userId).get();
    if (!snap.exists) return null;
    const data = snap.data() || {};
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

  const adminApp = getFirebaseAdminApp();
  if (adminApp) {
    try {
      const snap = await getFirestore(adminApp)
        .collection("users")
        .where("isAdmin", "==", true)
        .get();
      for (const docSnap of snap.docs) {
        const email = String(docSnap.data()?.email || "").trim();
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

/**
 * Sends a high-priority FCM push notification to all admin device tokens
 * stored on `users` (`isAdmin == true`), falling back to the `sona_admins` topic.
 * Respects notification toggles in `settings/storefront`.
 */
export async function sendAdminFcmNotification(
  payload: AdminFcmPayload
): Promise<AdminFcmResult> {
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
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
    const firestore = getFirestore(adminApp);
    const messaging = getMessaging(adminApp);

    const eventType = payload.data?.type || "";
    try {
      const settingsSnap = await firestore
        .collection("settings")
        .doc("storefront")
        .get();
      if (settingsSnap.exists) {
        const s = settingsSnap.data() || {};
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
    const adminsSnap = await firestore
      .collection("users")
      .where("isAdmin", "==", true)
      .get();

    for (const docSnap of adminsSnap.docs) {
      const tokens = docSnap.data()?.fcmTokens;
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

    const androidConfig = {
      priority: "high" as const,
      notification: {
        channelId: "sona_admin_alerts",
        sound: "default",
      },
    };

    const tokens = Array.from(tokenOwners.keys());
    if (tokens.length > 0) {
      const multicastRes = await messaging.sendEachForMulticast({
        tokens,
        notification: {
          title: payload.title,
          body: payload.body,
        },
        data: stringData,
        android: androidConfig,
      });

      // Prune stale/unregistered tokens so future sends remain clean
      const invalidTokens: string[] = [];
      multicastRes.responses.forEach((resp, idx) => {
        const code = resp.error?.code;
        if (
          !resp.success &&
          (code === "messaging/registration-token-not-registered" ||
            code === "messaging/invalid-registration-token")
        ) {
          invalidTokens.push(tokens[idx]);
        }
      });

      if (invalidTokens.length > 0) {
        const updates: Promise<unknown>[] = [];
        for (const badToken of invalidTokens) {
          for (const uid of tokenOwners.get(badToken) || []) {
            updates.push(
              firestore
                .collection("users")
                .doc(uid)
                .update({
                  fcmTokens: FieldValue.arrayRemove(badToken),
                })
                .catch(() => {})
            );
          }
        }
        await Promise.all(updates);
      }

      if (multicastRes.successCount > 0) {
        return {
          sent: true,
          mode: "multicast-tokens",
          deliveredCount: multicastRes.successCount,
        };
      }
    }

    await messaging.send({
      topic: "sona_admins",
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: stringData,
      android: androidConfig,
    });

    return {
      sent: true,
      mode: "topic-sona_admins",
      deliveredCount: 1,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send FCM notification";
    console.error(`FCM admin notification error (${payload.simLabel || "alert"}):`, error);
    return {
      sent: false,
      mode: "error",
      deliveredCount: 0,
      error: message,
    };
  }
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
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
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
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    const userDoc = await getFirestore(adminApp)
      .collection("users")
      .doc(decoded.uid)
      .get();

    if (!userDoc.exists || userDoc.data()?.isAdmin !== true) {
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
