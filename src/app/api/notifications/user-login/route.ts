import { NextResponse } from "next/server";
import { sendAdminFcmNotification } from "@/lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { uid, email, displayName, provider } = body as {
      uid?: string;
      email?: string;
      displayName?: string;
      provider?: "google" | "google-onetap" | "facebook" | "guest";
    };

    const safeName = displayName?.trim() || "Customer";
    const safeEmail = email?.trim() || "No email";
    const providerLabel =
      provider === "facebook"
        ? "Facebook"
        : provider === "google-onetap"
          ? "Google One-Tap"
          : "Google";

    const result = await sendAdminFcmNotification({
      title: "New Customer Login • Sona Jewellers",
      body: `${safeName} (${safeEmail}) signed in via ${providerLabel}`,
      simLabel: "User login event",
      data: {
        type: "user_login",
        uid: uid || "",
        email: safeEmail,
        displayName: safeName,
        provider: provider || "google",
      },
    });

    if (result.mode === "error") {
      return NextResponse.json(
        { sent: false, error: result.error || "Failed to send FCM notification" },
        { status: 500 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("FCM admin login notification error:", error);
    return NextResponse.json(
      { sent: false, error: "Failed to send FCM notification" },
      { status: 500 }
    );
  }
}
