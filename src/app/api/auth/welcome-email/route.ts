import { corsJson, corsOptionsResponse, sendEmail } from "@/lib/mailer";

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

    const safeName = displayName?.trim() || "Valued Patron";
    const providerLabel =
      provider === "facebook"
        ? "Facebook"
        : provider === "google-onetap"
          ? "Google One-Tap"
          : "Google";

    const html = `
      <!DOCTYPE html>
      <html>
        <body style="margin:0;padding:0;background-color:#FFFFFF;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#2A181D;">
          <div style="max-width:600px;margin:24px auto;border:1px solid #E6D5CF;border-radius:16px;overflow:hidden;background:#FFFFFF;">
            <div style="background-color:#FBEAE3;padding:28px 32px;text-align:center;border-bottom:1px solid #E6D5CF;">
              <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#B52B4B;font-weight:600;">
                SONA JEWELLERS • HERITAGE ATELIER
              </p>
              <h1 style="margin:10px 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:600;color:#2A181D;">
                Welcome, ${safeName}
              </h1>
              <p style="margin:0;font-size:14px;color:#5D3D44;">
                Thank you for signing in via ${providerLabel}
              </p>
            </div>
            <div style="padding:32px;">
              <p style="font-size:15px;line-height:1.7;margin:0 0 16px;color:#3A2329;">
                Namaste ${safeName},
              </p>
              <p style="font-size:15px;line-height:1.7;margin:0 0 20px;color:#3A2329;">
                We are delighted to welcome you to the <strong>Sona Jewellers</strong> online boutique. Explore our handcrafted Gram jewellery, Rajwadi, AD &amp; Mosonite sets, South Indian necklaces, and Semi bridal collections—crafted to elevate every celebration.
              </p>
              <div style="background:#FBEAE3;border-radius:12px;padding:18px 20px;margin-bottom:24px;border:1px solid #E6D5CF;">
                <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#B52B4B;letter-spacing:0.5px;">
                  YOUR PATRON PRIVILEGES
                </p>
                <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#3A2329;">
                  <li>Cash on Delivery (COD) with live doorstep location pin</li>
                  <li>Complimentary Store Pickup &amp; Live Video Call Styling</li>
                  <li>7-Day Hassle-Free Exchange &amp; Wishlist Sync</li>
                </ul>
              </div>
              <div style="text-align:center;margin:26px 0 10px;">
                <span style="display:inline-block;background:#B52B4B;color:#FFFFFF;padding:13px 28px;border-radius:999px;font-size:14px;font-weight:600;letter-spacing:0.5px;">
                  Explore the Royal Bridal Edit
                </span>
              </div>
            </div>
            <div style="background:#FBEAE3;padding:16px 24px;text-align:center;font-size:12px;color:#6E4D55;border-top:1px solid #E6D5CF;">
              Sona Jewellers • Handcrafted Indian Ethnic &amp; Bridal Adornments
            </div>
          </div>
        </body>
      </html>
    `;

    const result = await sendEmail({
      to: email,
      subject: "Welcome to Sona Jewellers — Your Royal Bridal Atelier Awaits",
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
