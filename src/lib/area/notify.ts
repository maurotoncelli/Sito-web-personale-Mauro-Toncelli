import nodemailer from "nodemailer";
import { site } from "@/data/site";

/**
 * Avviso a Mauro per email quando il cliente fa qualcosa di importante.
 * Parte dal sito, quindi arriva anche con FlowDesk spento. Usa la stessa
 * casella SMTP del modulo contatti. Se l'invio fallisce non blocca il cliente:
 * l'evento è comunque nel registro e FlowDesk lo rilegge.
 */
export async function notifyOwner(subject: string, lines: string[]): Promise<boolean> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return false;
  const port = Number(SMTP_PORT ?? 465);
  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    await transporter.sendMail({
      from: `"Area clienti maurotoncelli.it" <${SMTP_USER}>`,
      to: process.env.AREA_NOTIFY_EMAIL || site.email,
      subject: `[Area clienti] ${subject}`,
      text: lines.join("\n"),
    });
    return true;
  } catch (err) {
    console.error("area notify failed:", err);
    return false;
  }
}
