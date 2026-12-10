import {
  getAdminNotificationEmails,
  resolveUserContactById,
  sendAdminFcmNotification,
} from "@/lib/firebase-admin";
import { corsJson, corsOptionsResponse, sendEmail } from "@/lib/mailer";

export async function OPTIONS() {
  return corsOptionsResponse();
}

const STATUS_META: Record<
  string,
  { heading: string; message: string; badgeColor: string }
> = {
  pending: {
    heading: "Order Pending Atelier Review",
    message:
      "Your order has been received and is awaiting confirmation from our Jabalpur showroom team.",
    badgeColor: "#8A6A72",
  },
  accepted: {
    heading: "Order Accepted by Atelier",
    message:
      "Wonderful news! Our master jewellers have accepted your order and begun preparing your pieces.",
    badgeColor: "#B52B4B",
  },
  confirmed: {
    heading: "Order Confirmed",
    message:
      "Your Sona Jewellers order is confirmed and queued for quality inspection & signature gift packaging.",
    badgeColor: "#B52B4B",
  },
  packed: {
    heading: "Jewellery Packed & Sealed",
    message:
      "Your jewellery pieces have passed 22K finish inspection and are securely sealed in our heirloom velvet box.",
    badgeColor: "#931F3B",
  },
  shipped: {
    heading: "Order Shipped • On the Way",
    message:
      "Your insured Sona Jewellers parcel has been dispatched and is on its way to your pinned address.",
    badgeColor: "#1F7A4C",
  },
  delivered: {
    heading: "Order Delivered",
    message:
      "Your Sona Jewellers parcel has been delivered. We hope these heirlooms bring timeless joy to your celebrations!",
    badgeColor: "#1F7A4C",
  },
  cancelled: {
    heading: "Order Cancelled",
    message:
      "Your order has been cancelled as requested. Feel free to explore our boutique anytime.",
    badgeColor: "#B52B4B",
  },
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      orderId,
      orderNumber,
      userId,
      status,
      customerEmail: rawEmail,
      customerName: rawName,
      paymentMethod,
      totalINR,
      itemsSummary,
      cancelledBy,
      reason,
    } = body as {
      orderId?: string;
      orderNumber?: string;
      userId?: string;
      status?: string;
      customerEmail?: string;
      customerName?: string;
      paymentMethod?: string;
      totalINR?: number;
      itemsSummary?: string;
      cancelledBy?: "customer" | "admin";
      reason?: string;
    };

    if (!status || (!orderNumber && !orderId)) {
      return corsJson(
        { sent: false, error: "orderNumber (or orderId) and status are required" },
        { status: 400 }
      );
    }

    const normalizedStatus = status.trim().toLowerCase();
    const resolvedUser =
      !rawEmail || !rawName ? await resolveUserContactById(userId) : null;

    const customerEmail = (rawEmail || resolvedUser?.email || "").trim();
    const customerName =
      (rawName || resolvedUser?.displayName || "").trim() || "Valued Patron";
    const refLabel = orderNumber || orderId || "Order";

    const meta = STATUS_META[normalizedStatus] || {
      heading: `Order Status Updated: ${normalizedStatus.toUpperCase()}`,
      message: `Your order ${refLabel} status has been updated to ${normalizedStatus.toUpperCase()}.`,
      badgeColor: "#B52B4B",
    };

    const customerHtml = `
      <!DOCTYPE html>
      <html>
        <body style="margin:0;padding:0;background:#FFFFFF;font-family:Arial,sans-serif;color:#2A181D;">
          <div style="max-width:600px;margin:24px auto;border:1px solid #E6D5CF;border-radius:16px;overflow:hidden;">
            <div style="background:#FBEAE3;padding:24px 28px;border-bottom:1px solid #E6D5CF;">
              <p style="margin:0;font-size:11px;letter-spacing:2.5px;color:#B52B4B;font-weight:700;">SONA JEWELLERS • ORDER UPDATE</p>
              <h2 style="margin:8px 0 6px;font-family:Georgia,serif;font-size:24px;">${meta.heading}</h2>
              <span style="display:inline-block;background:${meta.badgeColor};color:#FFFFFF;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">
                ${normalizedStatus}
              </span>
            </div>
            <div style="padding:26px 28px;">
              <p style="font-size:14.5px;margin-top:0;">Namaste ${customerName},</p>
              <p style="font-size:14px;line-height:1.65;color:#3A2329;">${meta.message}</p>
              <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-top:16px;font-size:13px;line-height:1.6;">
                <strong>Order Reference:</strong> ${refLabel}<br/>
                ${paymentMethod ? `<strong>Payment Mode:</strong> ${paymentMethod === "COD" ? "Cash on Delivery" : paymentMethod}<br/>` : ""}
                ${typeof totalINR === "number" && totalINR > 0 ? `<strong>Total Amount:</strong> &#8377;${totalINR.toLocaleString("en-IN")}<br/>` : ""}
                ${itemsSummary ? `<strong>Items:</strong> ${itemsSummary}<br/>` : ""}
                ${reason ? `<strong>Note:</strong> ${reason}` : ""}
              </div>
            </div>
            <div style="background:#FBEAE3;padding:14px 24px;text-align:center;font-size:12px;color:#6E4D55;border-top:1px solid #E6D5CF;">
              Sona Jewellers • Handcrafted Indian Ethnic &amp; Bridal Adornments
            </div>
          </div>
        </body>
      </html>
    `;

    const customerResult = customerEmail
      ? await sendEmail({
          to: customerEmail,
          subject: `Sona Jewellers • Order ${refLabel} is now ${normalizedStatus.toUpperCase()}`,
          html: customerHtml,
          simLabel: "Order Status Update",
        })
      : { sent: false, mode: "no-customer-email", recipients: [] };

    let adminResult = null;
    let adminFcmResult = null;
    if (normalizedStatus === "cancelled" && cancelledBy === "customer") {
      const adminEmails = await getAdminNotificationEmails();
      const [emailRes, fcmRes] = await Promise.all([
        adminEmails.length > 0
          ? sendEmail({
              to: adminEmails,
              subject: `COD Order Cancelled by Customer — ${refLabel}`,
              html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:20px auto;border:1px solid #E6D5CF;border-radius:14px;overflow:hidden;">
            <div style="background:#FBEAE3;padding:18px 22px;border-bottom:1px solid #E6D5CF;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;color:#B52B4B;">COD ORDER CANCELLED BY CUSTOMER</p>
              <h2 style="margin:6px 0 0;font-family:Georgia,serif;">${refLabel}</h2>
            </div>
            <div style="padding:20px 22px;font-size:13.5px;line-height:1.6;color:#2A181D;">
              <p><strong>Customer:</strong> ${customerName} (${customerEmail || userId || "N/A"})</p>
              <p><strong>Reason:</strong> ${reason || "Cancelled before admin acceptance"}</p>
            </div>
          </div>
        `,
              simLabel: "Admin Cancel Notice",
            })
          : Promise.resolve(null),
        sendAdminFcmNotification({
          title: `Order Cancelled • ${refLabel}`,
          body: `${customerName} cancelled COD order ${refLabel}${reason ? ` (${reason})` : ""}`,
          simLabel: "Order Cancel Alert",
          data: {
            type: "order_cancelled",
            orderId: orderId || "",
            orderNumber: orderNumber || "",
            userId: userId || "",
            customerName,
            customerEmail,
            paymentMethod: paymentMethod || "",
            totalINR: String(totalINR ?? 0),
          },
        }),
      ]);
      adminResult = emailRes;
      adminFcmResult = fcmRes;
    }

    return corsJson({
      sent: customerResult.sent || Boolean(adminResult?.sent) || Boolean(adminFcmResult?.sent),
      mode: customerResult.mode,
      recipient: customerEmail || null,
      adminNotified: Boolean(adminResult?.sent) || Boolean(adminFcmResult?.sent),
      adminFcm: adminFcmResult,
    });
  } catch (err) {
    console.error("Order status mail error:", err);
    return corsJson(
      { sent: false, error: "Failed to send order status email" },
      { status: 500 }
    );
  }
}
