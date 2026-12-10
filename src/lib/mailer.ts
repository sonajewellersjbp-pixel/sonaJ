import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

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
