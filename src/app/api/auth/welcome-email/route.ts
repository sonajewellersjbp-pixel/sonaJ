import {
  corsJson,
  corsOptionsResponse,
  escapeEmailHtml,
  renderBrandEmailShell,
  sendEmail,
} from "@/lib/mailer";
import { getSiteUrl } from "@/lib/site";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, displayName, provider } = body as {
      email?: string;
      displayName?: string;
      provider?: "google" | "google-onetap" | "facebook" | "guest";
    };

    if (!email) {
      return corsJson(
        { sent: false, error: "Email address is required" },
        { status: 400 }
      );
    }

    const safeName = escapeEmailHtml(displayName?.trim() || "Valued Patron");
    const providerLabel =
      provider === "google-onetap" ? "Google One-Tap" : "Google";
    const siteUrl = getSiteUrl();

    const bodyHtml = `
      <p style="font-size:15px;line-height:1.7;margin:0 0 14px;color:#3A2329;">
        Namaste ${safeName},
      </p>
      <p style="font-size:14.5px;line-height:1.7;margin:0 0 20px;color:#3A2329;">
        We are delighted to welcome you to the <strong>Sona Jewellers</strong> online boutique. Discover our handcrafted One Gram Jewellery, Rajwadi, AD, Mosonite, Temple, and heritage necklace sets designed for weddings and festive occasions.
      </p>
      <div style="background:#FBEAE3;border-radius:12px;padding:18px 20px;border:1px solid #E6D5CF;">
        <p style="margin:0 0 8px;font-size:12.5px;font-weight:700;color:#B52B4B;letter-spacing:0.6px;text-transform:uppercase;">
          Shopping Highlights
        </p>
        <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.75;color:#3A2329;">
          <li>Cash on Delivery (COD) with doorstep location pin at checkout</li>
          <li>Showroom pickup option at Kamaniya Gate, Jabalpur</li>
          <li>Saved wishlist favourites &amp; live order tracking anytime</li>
        </ul>
      </div>
    `;

    const html = renderBrandEmailShell({
      eyebrow: "Sona Jewellers • Heritage Atelier",
      title: `Welcome, ${safeName}`,
      subtitle: `Thank you for signing in with ${providerLabel}`,
      bodyHtml,
      ctaLabel: "Shop Sona Jewellers",
      ctaHref: `${siteUrl}/#collection`,
      siteUrl,
    });

    const result = await sendEmail({
      to: email,
      subject: "Welcome to Sona Jewellers — Handcrafted Jewellery Collection",
      html,
      simLabel: "Welcome Mail",
    });

    return corsJson({
      sent: result.sent,
      mode: result.mode,
      recipient: email,
    });
  } catch (error) {
    console.error("Welcome email error:", error);
    return corsJson(
      { sent: false, error: "Failed to dispatch welcome email" },
      { status: 500 }
    );
  }
}
