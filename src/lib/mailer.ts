import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getSiteUrl } from "@/lib/site";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Google-Access-Token",
};

export function corsOptionsResponse() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function corsJson(body: unknown, init?: { status?: number }) {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: CORS_HEADERS,
  });
}

export function escapeEmailHtml(value?: string | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatPaymentMethodLabel(method?: string): string {
  const upper = String(method ?? "").trim().toUpperCase();
  if (upper === "COD") return "Cash on Delivery (COD)";
  if (upper === "STORE_PICKUP") return "Showroom Store Pickup";
  return "Online / UPI Payment";
}

export interface BrandEmailShellOptions {
  eyebrow: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeColor?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
  siteUrl?: string;
}

/**
 * Renders the shared Sona Jewellers transactional email wrapper with a direct
 * clickable button and footer website link resolved from environment config.
 */
export function renderBrandEmailShell({
  eyebrow,
  title,
  subtitle,
  badgeText,
  badgeColor = "#B52B4B",
  bodyHtml,
  ctaLabel = "Visit Sona Jewellers",
  ctaHref,
  siteUrl: providedSiteUrl,
}: BrandEmailShellOptions): string {
  const siteUrl = (providedSiteUrl || getSiteUrl()).replace(/\/+$/, "");
  const buttonHref = ctaHref || siteUrl;
  const displayDomain = siteUrl.replace(/^https?:\/\//i, "");

  return `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background-color:#FFFDFC;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#2A181D;">
        <div style="max-width:600px;margin:24px auto;border:1px solid #E6D5CF;border-radius:18px;overflow:hidden;background:#FFFFFF;box-shadow:0 8px 28px rgba(42,24,29,0.06);">
          <div style="background-color:#FBEAE3;padding:28px 30px;text-align:center;border-bottom:1px solid #E6D5CF;">
            <p style="margin:0;font-size:11px;letter-spacing:2.8px;text-transform:uppercase;color:#B52B4B;font-weight:700;">
              ${eyebrow}
            </p>
            <h1 style="margin:10px 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:600;color:#2A181D;line-height:1.25;">
              ${title}
            </h1>
            ${subtitle ? `<p style="margin:4px 0 0;font-size:13.5px;color:#5D3D44;line-height:1.5;">${subtitle}</p>` : ""}
            ${badgeText ? `<div style="margin-top:12px;"><span style="display:inline-block;background:${badgeColor};color:#FFFFFF;padding:5px 14px;border-radius:999px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;">${escapeEmailHtml(badgeText)}</span></div>` : ""}
          </div>
          <div style="padding:28px 30px;">
            ${bodyHtml}
            <div style="text-align:center;margin:26px 0 6px;">
              <a href="${buttonHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#B52B4B;color:#FFFFFF;text-decoration:none;padding:13px 30px;border-radius:999px;font-size:14px;font-weight:700;letter-spacing:0.4px;">
                ${escapeEmailHtml(ctaLabel)} &rarr;
              </a>
            </div>
            <p style="margin:12px 0 0;text-align:center;font-size:12px;color:#6E4D55;">
              Or open directly: <a href="${siteUrl}" target="_blank" rel="noopener noreferrer" style="color:#B52B4B;text-decoration:underline;font-weight:600;">${escapeEmailHtml(displayDomain)}</a>
            </p>
          </div>
          <div style="background:#FBEAE3;padding:16px 24px;text-align:center;font-size:12px;color:#5D3D44;border-top:1px solid #E6D5CF;line-height:1.6;">
            <strong style="color:#2A181D;">Sona Jewellers</strong> &bull; Kamaniya Gate, Jabalpur<br/>
            Handcrafted Indian Ethnic &amp; Heritage Jewellery &bull;
            <a href="${siteUrl}" target="_blank" rel="noopener noreferrer" style="color:#B52B4B;text-decoration:none;font-weight:600;">${escapeEmailHtml(displayDomain)}</a>
          </div>
        </div>
      </body>
    </html>
  `;
}

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  html: string;
  simLabel?: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  simLabel,
}: SendMailOptions): Promise<{ sent: boolean; mode: string; recipients: string[] }> {
  const recipients = (Array.isArray(to) ? to : [to])
    .map((e) => e.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    return { sent: false, mode: "no-recipient", recipients: [] };
  }

  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpSecure = process.env.SMTP_SECURE === "true";
  const smtpFrom =
    process.env.SMTP_FROM || '"Sona Jewellers" <atelier@sonajewellers.in>';

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.info(
      `[Sona Jewellers Mail - Dev Simulation${simLabel ? ` (${simLabel})` : ""}] To: ${recipients.join(", ")} | Subject: ${subject}`
    );
    return {
      sent: true,
      mode: "simulated-no-smtp-env",
      recipients,
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: smtpFrom,
    to: recipients.join(", "),
    subject,
    html,
  });

  return {
    sent: true,
    mode: "smtp",
    recipients,
  };
}
