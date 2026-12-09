import nodemailer from "nodemailer";
import { site } from "@/data/site";

/**
 * Avviso a Mauro per email quando il cliente fa qualcosa di importante.
 * Parte dal sito, quindi arriva anche con FlowDesk spento. Usa la stessa
 * casella SMTP del modulo contatti. Se l'invio fallisce non blocca il cliente:
 * l'evento è comunque nel registro e FlowDesk lo rilegge.
 */
function transport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  const port = Number(SMTP_PORT ?? 465);
  return {
    from: SMTP_USER,
    mailer: nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    }),
  };
}

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

/**
 * Email al cliente: la conferma del preventivo accettato o del contratto
 * firmato, con dentro tutto quello che ha accettato (è il «supporto durevole»
 * che la legge chiede per i contratti a distanza). Mauro la riceve in copia
 * nascosta (salvo `bccOwner: false`, es. per i codici OTP). Se non parte, chi
 * chiama lo segna e FlowDesk avvisa Mauro di mandarla a mano.
 */
export async function sendClientMail(
  to: string | string[],
  subject: string,
  lines: string[],
  options?: { attachments?: MailAttachment[]; bccOwner?: boolean }
): Promise<boolean> {
  const t = transport();
  if (!t) return false;
  try {
    await t.mailer.sendMail({
      from: `"${site.name}" <${t.from}>`,
      to,
      bcc: options?.bccOwner === false ? undefined : (process.env.AREA_NOTIFY_EMAIL || site.email),
      replyTo: site.email,
      subject,
      text: lines.join("\n"),
      attachments: options?.attachments,
    });
    return true;
  } catch (err) {
    console.error("area client mail failed:", err);
    return false;
  }
}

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
