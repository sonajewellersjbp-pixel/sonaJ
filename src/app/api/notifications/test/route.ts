import { sendAdminFcmNotification, verifyAdminRequest } from "@/lib/firebase-admin";
import { corsJson, corsOptionsResponse } from "@/lib/mailer";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: Request) {
  const authCheck = await verifyAdminRequest(request);
  if (!authCheck.authorized) {
    return corsJson(
      { sent: false, error: authCheck.error || "Unauthorized" },
      { status: authCheck.status || 401 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    eventType?: "new_order" | "user_login" | "test";
  };
  const eventType = body.eventType || "test";

  const title =
    eventType === "new_order"
      ? "Test New Order Alert • Sona Jewellers"
      : eventType === "user_login"
        ? "Test Customer Sign-In • Sona Jewellers"
        : "Test FCM Alert • Sona Admin";

  const messageBody =
    eventType === "new_order"
      ? "Sample Order alert check — FCM notifications are active."
      : eventType === "user_login"
        ? "Sample Customer Sign-In alert check — FCM notifications are active."
        : "Push notifications are connected and working properly.";

  const result = await sendAdminFcmNotification({
    title,
    body: messageBody,
    simLabel: "Admin Test Push",
    data: {
      type: eventType,
    },
  });

  return corsJson(result, { status: result.mode === "error" ? 500 : 200 });
}
