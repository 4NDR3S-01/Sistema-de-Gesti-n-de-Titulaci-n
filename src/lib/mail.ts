import "server-only";
import { appendFileSync } from "node:fs";
import nodemailer, { type Transporter } from "nodemailer";
import type { Mail } from "@/lib/mail-templates";

/**
 * Envío de correos por SMTP (por defecto, Gmail con una contraseña de aplicación).
 * Variables: SMTP_USER y SMTP_PASSWORD (obligatorias para enviar), SMTP_HOST, SMTP_PORT,
 * MAIL_FROM y APP_URL (opcionales). Sin credenciales, el sistema sigue funcionando y no envía.
 * Con MAIL_OUTBOX_FILE (pruebas), los correos se escriben en ese archivo en vez de enviarse.
 */

export type MailResult = "sent" | "skipped" | "failed";

let transporter: Transporter | null = null;

function transport(): Transporter | null {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!user || !pass) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user, pass: pass.replaceAll(" ", "") },
      // En el servidor la respuesta espera al envío: no puede colgarse.
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }
  return transporter;
}

/** Dirección pública del sistema, para los enlaces de los correos. */
export function appUrl(): string {
  const url = process.env.APP_URL ?? process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "https://gestion-titulacion.vercel.app";
  return url.replace(/\/+$/, "");
}

/** Envía un correo. Nunca lanza: un fallo de correo no debe impedir que el trámite avance. */
export async function sendMail(to: string[], mail: Mail): Promise<MailResult> {
  const recipients = [...new Set(to.map((address) => address.trim().toLowerCase()).filter(Boolean))];
  if (recipients.length === 0) return "skipped";

  const outbox = process.env.MAIL_OUTBOX_FILE;
  if (outbox) {
    appendFileSync(
      outbox,
      `${JSON.stringify({ to: recipients, subject: mail.subject, text: mail.text, attachments: mail.attachments?.map((file) => file.filename) ?? [] })}\n`,
    );
    return "sent";
  }

  const smtp = transport();
  if (!smtp) return "skipped";
  // Un correo por persona, como destinatario directo: los servidores institucionales
  // (Microsoft 365) desconfían de los mensajes en copia oculta enviados desde Gmail y
  // los mandan a no deseado o a cuarentena. Así nadie ve el correo de otro y el
  // remitente no recibe copias.
  const results = await Promise.all(
    recipients.map(async (address) => {
      try {
        await smtp.sendMail({
          // Nombre propio del sistema: un Gmail que firma con el nombre de la universidad
          // parece suplantación para Microsoft 365, que lo retiene sin avisar.
          from: process.env.MAIL_FROM ?? `"Sistema de Gestión de Titulación" <${process.env.SMTP_USER}>`,
          replyTo: process.env.MAIL_REPLY_TO ?? process.env.SMTP_USER,
          to: address,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
          attachments: mail.attachments,
        });
        return true;
      } catch (error) {
        console.error("No se pudo enviar el correo", mail.subject, error instanceof Error ? error.message : error);
        return false;
      }
    }),
  );
  return results.every(Boolean) ? "sent" : "failed";
}

/** Estado del correo para mostrarlo en Administración (sin revelar la contraseña). */
export function mailStatus(): { configured: boolean; sender: string | null } {
  const user = process.env.SMTP_USER ?? null;
  return { configured: Boolean(user && process.env.SMTP_PASSWORD), sender: process.env.MAIL_FROM ?? user };
}
