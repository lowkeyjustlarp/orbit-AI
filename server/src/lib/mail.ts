import nodemailer, { type Transporter } from "nodemailer";
import { config } from "../config.js";

// Sends sign-up and password-reset codes. Works with any SMTP server, for example
// Gmail (smtp.gmail.com, port 465, with an "App password"). When SMTP isn't set up,
// emails are simply not sent and accounts don't need verifying.

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!config.mail.enabled) return null;
  if (!transporter) {
    transporter = config.mail.testMode
      ? nodemailer.createTransport({ jsonTransport: true })
      : nodemailer.createTransport({
          host: config.mail.host,
          port: config.mail.port,
          secure: config.mail.port === 465,
          auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
        });
  }
  return transporter;
}

export async function sendCodeEmail(to: string, code: string, purpose: "verify" | "reset"): Promise<boolean> {
  const t = getTransporter();
  if (!t) return false;
  const subject = purpose === "verify" ? `Your Orbit AI code: ${code}` : `Reset your Orbit AI password: ${code}`;
  const intro = purpose === "verify" ? "Welcome to Orbit AI! Use this code to confirm your email:" : "Someone asked to reset your Orbit AI password. Use this code:";
  const text = `${intro}\n\n    ${code}\n\nThe code works for 15 minutes. If you didn't ask for this, you can ignore this email.`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:24px">
<p>${intro}</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:700;text-align:center;margin:24px 0">${code}</p>
<p style="color:#666;font-size:13px">The code works for 15 minutes. If you didn't ask for this, you can ignore this email.</p></div>`;
  try {
    await t.sendMail({ from: config.mail.from, to, subject, text, html });
    // Test mode (SMTP_HOST=test) never sends real mail; it prints the code so tests can read it.
    if (config.mail.testMode) console.log(`[mail:test] ${purpose} code for ${to}: ${code}`);
    return true;
  } catch (err) {
    // Never log the code or the full address.
    console.error("[mail] Could not send email:", err instanceof Error ? err.message : err);
    return false;
  }
}
