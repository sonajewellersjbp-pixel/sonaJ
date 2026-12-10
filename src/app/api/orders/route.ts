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
import { Order } from "@/types";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const order = (rawBody?.order ?? rawBody) as Order & {
      customer?: { name?: string; email?: string; phone?: string };
    };

    if (!order || !order.orderNumber) {
      return corsJson(
        { sent: false, error: "Invalid order payload" },
        { status: 400 }
      );
    }

    const userFromDb =
      !order.customerEmail || !order.customerName || !order.customerPhone
        ? await resolveUserContactById(order.userId)
        : null;

    const customerName =
      order.customerName ||
      rawBody?.customer?.name ||
      order.deliveryAddress?.fullName ||
      userFromDb?.displayName ||
      "Valued Patron";
    const customerEmail =
      order.customerEmail ||
      rawBody?.customer?.email ||
      order.deliveryAddress?.email ||
      userFromDb?.email ||
      "";
    const customerPhone =
      order.customerPhone ||
      rawBody?.customer?.phone ||
      order.deliveryAddress?.phone ||
      userFromDb?.phone ||
      "";

    // 🔒 Server-side guard: order email must match the signed-in account email.
    if (order.userId) {
      const authUser = await resolveUserContactById(order.userId);
      if (
        authUser?.email &&
        customerEmail &&
        authUser.email.toLowerCase() !== customerEmail.toLowerCase()
      ) {
        return corsJson(
          {
            sent: false,
            error: "Order email must match the signed-in account email.",
          },
          { status: 400 }
        );
      }
    }

    const siteUrl = getSiteUrl();
    const safeCustomerName = escapeEmailHtml(customerName);
    const safeOrderNumber = escapeEmailHtml(order.orderNumber);
    const itemsRows = (order.items || [])
      .map(
        (item) => `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #F1DFD9;font-size:13.5px;color:#2A181D;">
              ${escapeEmailHtml(item.product?.name || item.productId)} <span style="color:#6E4D55;">(${escapeEmailHtml(item.selectedFinish)})</span> &times; ${item.quantity}
            </td>
            <td style="padding:10px 0;border-bottom:1px solid #F1DFD9;font-size:13.5px;text-align:right;font-weight:700;color:#2A181D;">
              &#8377;${((item.product?.priceINR || 0) * item.quantity).toLocaleString("en-IN")}
            </td>
          </tr>
        `
      )
      .join("");

    const paymentLabel = formatPaymentMethodLabel(order.paymentMethod);

    const locationBlock = order.location
      ? `<p style="margin:10px 0 0;font-size:13px;">
           <strong>Pinned Delivery Location:</strong>
           <a href="${escapeEmailHtml(order.location.osmUrl)}" target="_blank" rel="noopener noreferrer" style="color:#B52B4B;">
             ${order.location.lat.toFixed(5)}, ${order.location.lng.toFixed(5)}
           </a><br/>
           <span style="color:#6E4D55;">${escapeEmailHtml(order.location.displayName)}</span>
         </p>`
      : "";

    const addressLine = [
      order.deliveryAddress?.street,
      order.deliveryAddress?.city,
      order.deliveryAddress?.state,
    ]
      .filter(Boolean)
      .map((part) => escapeEmailHtml(part))
      .join(", ");
    const pincodeText = order.deliveryAddress?.pincode
      ? ` - ${escapeEmailHtml(order.deliveryAddress.pincode)}`
      : "";

    const customerHtml = renderBrandEmailShell({
      eyebrow: "Sona Jewellers • Order Confirmation",
      title: `Order Received • ${safeOrderNumber}`,
      subtitle: `Payment Mode: <strong>${escapeEmailHtml(paymentLabel)}</strong>`,
      badgeText: order.status || "pending",
      siteUrl,
      ctaLabel: "Track My Order",
      ctaHref: `${siteUrl}/orders`,
      bodyHtml: `
        <p style="font-size:14.5px;line-height:1.65;margin-top:0;color:#3A2329;">
          Namaste ${safeCustomerName}, thank you for shopping with <strong>Sona Jewellers</strong>! Your order has been received and is awaiting confirmation.${order.paymentMethod === "COD" ? " You can view or manage this COD order anytime from My Orders before confirmation." : ""}
        </p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          ${itemsRows}
          <tr>
            <td style="padding:12px 0 0;font-weight:700;font-size:15px;color:#2A181D;">Total Payable</td>
            <td style="padding:12px 0 0;font-weight:700;font-size:16px;text-align:right;color:#B52B4B;">
              &#8377;${(order.totalINR || 0).toLocaleString("en-IN")}
            </td>
          </tr>
        </table>
        <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-top:16px;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#B52B4B;letter-spacing:0.6px;text-transform:uppercase;">Delivery Details</p>
          <p style="margin:0;font-size:13px;line-height:1.55;color:#3A2329;">
            ${addressLine}${pincodeText}
          </p>
          ${locationBlock}
        </div>
      `,
    });

    const adminHtml = renderBrandEmailShell({
      eyebrow: "Sona Jewellers • New Order Alert",
      title: `New Order ${safeOrderNumber}`,
      subtitle: `Payment: <strong>${escapeEmailHtml(paymentLabel)}</strong> &bull; Total: <strong>&#8377;${(order.totalINR || 0).toLocaleString("en-IN")}</strong>`,
      siteUrl,
      ctaLabel: "Open Storefront",
      ctaHref: siteUrl,
      bodyHtml: `
        <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
          <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#B52B4B;letter-spacing:0.5px;text-transform:uppercase;">Customer Details</p>
          <p style="margin:0;font-size:13.5px;line-height:1.65;color:#2A181D;">
            <strong>Name:</strong> ${safeCustomerName}<br/>
            <strong>Email:</strong> ${escapeEmailHtml(customerEmail || "N/A")}<br/>
            <strong>Mobile:</strong> ${escapeEmailHtml(customerPhone || "N/A")}
          </p>
        </div>
        <table style="width:100%;border-collapse:collapse;margin:12px 0;">
          ${itemsRows}
          <tr>
            <td style="padding:12px 0 0;font-weight:700;font-size:15px;">Order Total</td>
            <td style="padding:12px 0 0;font-weight:700;font-size:16px;text-align:right;color:#B52B4B;">
              &#8377;${(order.totalINR || 0).toLocaleString("en-IN")}
            </td>
          </tr>
        </table>
        <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-top:16px;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#B52B4B;letter-spacing:0.6px;text-transform:uppercase;">Delivery Address</p>
          <p style="margin:0;font-size:13px;line-height:1.55;color:#2A181D;">
            ${addressLine}${pincodeText}
          </p>
          ${locationBlock}
          ${order.notes ? `<p style="margin:8px 0 0;font-size:12.5px;color:#5D3D44;"><strong>Notes:</strong> ${escapeEmailHtml(order.notes)}</p>` : ""}
        </div>
      `,
    });

    const adminEmails = await getAdminNotificationEmails();
    const totalItems = (order.items || []).reduce(
      (sum, item) => sum + (item.quantity || 1),
      0
    );
    const formattedTotal = (order.totalINR || 0).toLocaleString("en-IN");

    const [customerResult, adminResult, adminFcmResult] = await Promise.all([
      customerEmail
        ? sendEmail({
            to: customerEmail,
            subject: `Sona Jewellers Order Received — ${order.orderNumber}`,
            html: customerHtml,
            simLabel: "Customer Order Mail",
          })
        : Promise.resolve({ sent: false, mode: "no-customer-email", recipients: [] }),
      adminEmails.length > 0
        ? sendEmail({
            to: adminEmails,
            subject: `New Order Received: ${order.orderNumber} (₹${formattedTotal} • ${order.paymentMethod})`,
            html: adminHtml,
            simLabel: "Admin Order Alert",
          })
        : Promise.resolve({ sent: false, mode: "no-admin-email", recipients: [] }),
      sendAdminFcmNotification({
        title: `New Order • ${order.orderNumber}`,
        body: `${customerName} ordered ${totalItems} item${totalItems === 1 ? "" : "s"} for ₹${formattedTotal} (${order.paymentMethod})`,
        simLabel: "New Order Alert",
        data: {
          type: "new_order",
          orderId: order.id || "",
          orderNumber: order.orderNumber || "",
          userId: order.userId || "",
          customerName,
          customerEmail: customerEmail || "",
          customerPhone: customerPhone || "",
          paymentMethod: order.paymentMethod || "",
          totalINR: String(order.totalINR || 0),
        },
      }),
    ]);

    return corsJson({
      sent: customerResult.sent || adminResult.sent || adminFcmResult.sent,
      customerMail: customerResult,
      adminMail: adminResult,
      adminFcm: adminFcmResult,
    });
  } catch (err) {
    console.error("Order email error:", err);
    return corsJson({ sent: false, error: "Order mail failed" }, { status: 500 });
  }
}













// import {
//   getAdminNotificationEmails,
//   resolveUserContactById,
//   sendAdminFcmNotification,
// } from "@/lib/firebase-admin";
// import { corsJson, corsOptionsResponse, sendEmail } from "@/lib/mailer";
// import { Order } from "@/types";

// export async function OPTIONS() {
//   return corsOptionsResponse();
// }

// export async function POST(request: Request) {
//   try {
//     const rawBody = await request.json();
//     const order = (rawBody?.order ?? rawBody) as Order & {
//       customer?: { name?: string; email?: string; phone?: string };
//     };

//     if (!order || !order.orderNumber) {
//       return corsJson(
//         { sent: false, error: "Invalid order payload" },
//         { status: 400 }
//       );
//     }

//     const userFromDb =
//       !order.customerEmail || !order.customerName || !order.customerPhone
//         ? await resolveUserContactById(order.userId)
//         : null;

//     const customerName =
//       order.customerName ||
//       rawBody?.customer?.name ||
//       order.deliveryAddress?.fullName ||
//       userFromDb?.displayName ||
//       "Valued Patron";
//     const customerEmail =
//       order.customerEmail ||
//       rawBody?.customer?.email ||
//       order.deliveryAddress?.email ||
//       userFromDb?.email ||
//       "";
//     const customerPhone =
//       order.customerPhone ||
//       rawBody?.customer?.phone ||
//       order.deliveryAddress?.phone ||
//       userFromDb?.phone ||
//       "";

//     const itemsRows = (order.items || [])
//       .map(
//         (item) => `
//           <tr>
//             <td style="padding:8px 0;border-bottom:1px solid #F1DFD9;font-size:13.5px;">
//               ${item.product?.name || item.productId} (${item.selectedFinish}) &times; ${item.quantity}
//             </td>
//             <td style="padding:8px 0;border-bottom:1px solid #F1DFD9;font-size:13.5px;text-align:right;font-weight:600;">
//               &#8377;${((item.product?.priceINR || 0) * item.quantity).toLocaleString("en-IN")}
//             </td>
//           </tr>
//         `
//       )
//       .join("");

//     const paymentLabel =
//       order.paymentMethod === "COD"
//         ? "Cash on Delivery (COD)"
//         : order.paymentMethod === "STORE_PICKUP"
//           ? "Boutique Store Pickup"
//           : "UPI / Card Payment";

//     const locationBlock = order.location
//       ? `<p style="margin:10px 0 0;font-size:13px;">
//            <strong>Pinned Delivery Location:</strong>
//            <a href="${order.location.osmUrl}" style="color:#B52B4B;">
//              ${order.location.lat.toFixed(5)}, ${order.location.lng.toFixed(5)}
//            </a><br/>
//            <span style="color:#6E4D55;">${order.location.displayName}</span>
//          </p>`
//       : "";

//     const customerHtml = `
//       <!DOCTYPE html>
//       <html>
//         <body style="margin:0;padding:0;background:#FFFFFF;font-family:Arial,sans-serif;color:#2A181D;">
//           <div style="max-width:600px;margin:24px auto;border:1px solid #E6D5CF;border-radius:16px;overflow:hidden;">
//             <div style="background:#FBEAE3;padding:24px 28px;border-bottom:1px solid #E6D5CF;">
//               <p style="margin:0;font-size:11px;letter-spacing:2.5px;color:#B52B4B;font-weight:700;">SONA JEWELLERS</p>
//               <h2 style="margin:8px 0 4px;font-family:Georgia,serif;font-size:24px;">Order Received • ${order.orderNumber}</h2>
//               <p style="margin:0;font-size:13.5px;color:#5D3D44;">Payment Mode: <strong>${paymentLabel}</strong> • Status: <strong style="text-transform:capitalize;">${order.status || "pending"}</strong></p>
//             </div>
//             <div style="padding:26px 28px;">
//               <p style="font-size:14.5px;margin-top:0;">Namaste ${customerName}, thank you for shopping with Sona Jewellers! Your order is currently awaiting atelier acceptance.${order.paymentMethod === "COD" ? " You can cancel this COD order from My Orders before it is accepted." : ""}</p>
//               <table style="width:100%;border-collapse:collapse;margin:16px 0;">
//                 ${itemsRows}
//                 <tr>
//                   <td style="padding:12px 0 0;font-weight:700;font-size:15px;">Total Payable</td>
//                   <td style="padding:12px 0 0;font-weight:700;font-size:15px;text-align:right;color:#B52B4B;">
//                     &#8377;${(order.totalINR || 0).toLocaleString("en-IN")}
//                   </td>
//                 </tr>
//               </table>
//               <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-top:16px;">
//                 <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#B52B4B;">DELIVERY DETAILS</p>
//                 <p style="margin:0;font-size:13px;line-height:1.5;">
//                   ${order.deliveryAddress?.street}, ${order.deliveryAddress?.city}, ${order.deliveryAddress?.state} - ${order.deliveryAddress?.pincode}
//                 </p>
//                 ${locationBlock}
//               </div>
//             </div>
//           </div>
//         </body>
//       </html>
//     `;

//     const adminHtml = `
//       <!DOCTYPE html>
//       <html>
//         <body style="margin:0;padding:0;background:#FFFFFF;font-family:Arial,sans-serif;color:#2A181D;">
//           <div style="max-width:600px;margin:24px auto;border:1px solid #E6D5CF;border-radius:16px;overflow:hidden;">
//             <div style="background:#FBEAE3;padding:22px 26px;border-bottom:1px solid #E6D5CF;">
//               <p style="margin:0;font-size:11px;letter-spacing:2.5px;color:#B52B4B;font-weight:700;">SONA JEWELLERS • NEW ORDER ALERT</p>
//               <h2 style="margin:8px 0 4px;font-family:Georgia,serif;font-size:23px;">New Order ${order.orderNumber}</h2>
//               <p style="margin:0;font-size:13px;color:#5D3D44;">Payment: <strong>${paymentLabel}</strong> • Total: <strong>&#8377;${(order.totalINR || 0).toLocaleString("en-IN")}</strong></p>
//             </div>
//             <div style="padding:24px 26px;">
//               <div style="background:#FBEAE3]/50;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-bottom:16px;">
//                 <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#B52B4B;">CUSTOMER PROFILE (User ID: ${order.userId})</p>
//                 <p style="margin:0;font-size:13.5px;line-height:1.6;">
//                   <strong>Name:</strong> ${customerName}<br/>
//                   <strong>Email:</strong> ${customerEmail || "N/A"}<br/>
//                   <strong>Mobile:</strong> ${customerPhone || "N/A"}
//                 </p>
//               </div>
//               <table style="width:100%;border-collapse:collapse;margin:12px 0;">
//                 ${itemsRows}
//                 <tr>
//                   <td style="padding:12px 0 0;font-weight:700;font-size:15px;">Order Total</td>
//                   <td style="padding:12px 0 0;font-weight:700;font-size:15px;text-align:right;color:#B52B4B;">
//                     &#8377;${(order.totalINR || 0).toLocaleString("en-IN")}
//                   </td>
//                 </tr>
//               </table>
//               <div style="background:#FBEAE3;border:1px solid #E6D5CF;border-radius:12px;padding:14px 16px;margin-top:16px;">
//                 <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#B52B4B;">DELIVERY ADDRESS</p>
//                 <p style="margin:0;font-size:13px;line-height:1.5;">
//                   ${order.deliveryAddress?.street}, ${order.deliveryAddress?.city}, ${order.deliveryAddress?.state} - ${order.deliveryAddress?.pincode}
//                 </p>
//                 ${locationBlock}
//                 ${order.notes ? `<p style="margin:8px 0 0;font-size:12.5px;color:#5D3D44;"><strong>Notes:</strong> ${order.notes}</p>` : ""}
//               </div>
//             </div>
//           </div>
//         </body>
//       </html>
//     `;

//     const adminEmails = await getAdminNotificationEmails();
//     const totalItems = (order.items || []).reduce(
//       (sum, item) => sum + (item.quantity || 1),
//       0
//     );
//     const formattedTotal = (order.totalINR || 0).toLocaleString("en-IN");

//     const [customerResult, adminResult, adminFcmResult] = await Promise.all([
//       customerEmail
//         ? sendEmail({
//             to: customerEmail,
//             subject: `Sona Jewellers Order Received — ${order.orderNumber}`,
//             html: customerHtml,
//             simLabel: "Customer Order Mail",
//           })
//         : Promise.resolve({ sent: false, mode: "no-customer-email", recipients: [] }),
//       adminEmails.length > 0
//         ? sendEmail({
//             to: adminEmails,
//             subject: `New Order Received: ${order.orderNumber} (₹${formattedTotal} • ${order.paymentMethod})`,
//             html: adminHtml,
//             simLabel: "Admin Order Alert",
//           })
//         : Promise.resolve({ sent: false, mode: "no-admin-email", recipients: [] }),
//       sendAdminFcmNotification({
//         title: `New Order • ${order.orderNumber}`,
//         body: `${customerName} ordered ${totalItems} item${totalItems === 1 ? "" : "s"} for ₹${formattedTotal} (${order.paymentMethod})`,
//         simLabel: "New Order Alert",
//         data: {
//           type: "new_order",
//           orderId: order.id || "",
//           orderNumber: order.orderNumber || "",
//           userId: order.userId || "",
//           customerName,
//           customerEmail: customerEmail || "",
//           customerPhone: customerPhone || "",
//           paymentMethod: order.paymentMethod || "",
//           totalINR: String(order.totalINR || 0),
//         },
//       }),
//     ]);

//     return corsJson({
//       sent: customerResult.sent || adminResult.sent || adminFcmResult.sent,
//       customerMail: customerResult,
//       adminMail: adminResult,
//       adminFcm: adminFcmResult,
//     });
//   } catch (err) {
//     console.error("Order email error:", err);
//     return corsJson({ sent: false, error: "Order mail failed" }, { status: 500 });
//   }
// }
