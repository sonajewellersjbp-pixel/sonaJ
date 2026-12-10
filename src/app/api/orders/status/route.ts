import {
  getAdminNotificationEmails,
  resolveUserContactById,
  sendAdminFcmNotification,
} from "@/lib/firebase-admin";
import {
  corsJson,
  corsOptionsResponse,
  escapeEmailHtml,
  formatPaymentMethodLabel,
  renderBrandEmailShell,
  sendEmail,
} from "@/lib/mailer";
import { getSiteUrl } from "@/lib/site";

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

    const siteUrl = getSiteUrl();
    const safeCustomerName = escapeEmailHtml(customerName);
    const safeRefLabel = escapeEmailHtml(refLabel);

    const meta = STATUS_META[normalizedStatus] || {
      heading: `Order Status Updated: ${normalizedStatus.toUpperCase()}`,
      message: `Your order ${safeRefLabel} status has been updated to ${normalizedStatus.toUpperCase()}.`,
      badgeColor: "#B52B4B",
    };

    const customerHtml = renderBrandEmailShell({
      eyebrow: "Sona Jewellers • Order Update",
      title: meta.heading,
      badgeText: normalizedStatus,
      badgeColor: meta.badgeColor,
      siteUrl,
      ctaLabel: "Track My Order",
      ctaHref: `${siteUrl}/orders`,
      bodyHtml: `
        <p style="font-size:14.5px;margin-top:0;color:#2A181D;">Namaste ${safeCustomerName},</p>
        <p style="font-size:14px;line-height:1.65;color:#3A2329;">${meta.message}</p>
        <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:15px 18px;margin-top:16px;font-size:13px;line-height:1.7;color:#2A181D;">
          <strong>Order Reference:</strong> ${safeRefLabel}<br/>
          ${paymentMethod ? `<strong>Payment Mode:</strong> ${escapeEmailHtml(formatPaymentMethodLabel(paymentMethod))}<br/>` : ""}
          ${typeof totalINR === "number" && totalINR > 0 ? `<strong>Total Amount:</strong> &#8377;${totalINR.toLocaleString("en-IN")}<br/>` : ""}
          ${itemsSummary ? `<strong>Items:</strong> ${escapeEmailHtml(itemsSummary)}<br/>` : ""}
          ${reason ? `<strong>Note:</strong> ${escapeEmailHtml(reason)}` : ""}
        </div>
      `,
    });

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
      const adminCancelHtml = renderBrandEmailShell({
        eyebrow: "COD Order Cancelled by Customer",
        title: safeRefLabel,
        badgeText: "Cancelled",
        siteUrl,
        ctaLabel: "Open Storefront",
        ctaHref: siteUrl,
        bodyHtml: `
          <div style="font-size:13.5px;line-height:1.65;color:#2A181D;">
            <p style="margin:0 0 8px;"><strong>Customer:</strong> ${safeCustomerName} (${escapeEmailHtml(customerEmail || userId || "N/A")})</p>
            <p style="margin:0;"><strong>Reason:</strong> ${escapeEmailHtml(reason || "Cancelled before confirmation")}</p>
          </div>
        `,
      });
      const [emailRes, fcmRes] = await Promise.all([
        adminEmails.length > 0
          ? sendEmail({
              to: adminEmails,
              subject: `COD Order Cancelled by Customer — ${refLabel}`,
              html: adminCancelHtml,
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
      {
        sent: false,
        error:
          err instanceof Error ? err.message : "Failed to send order status email",
      },
      { status: 500 }
    );
  }
}
