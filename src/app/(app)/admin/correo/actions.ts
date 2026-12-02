"use server";

import { requireUser } from "@/lib/current-user";
import { formResult, type FormState } from "@/lib/form-state";
import { appUrl, sendMail } from "@/lib/mail";
import { mailTemplates } from "@/lib/mail-templates";
import { formValues } from "@/lib/validation";

/** Administración envía un correo de prueba para comprobar la configuración. */
export async function sendTestMailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireUser(["ADMIN"]);
  const to = String(formData.get("to") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return formResult({ status: "error", message: "Revisa el correo.", errors: { to: ["Ingresa un correo válido."] }, values: formValues(formData) });
  }
  const result = await sendMail([to], mailTemplates.test({ base: appUrl(), sender: `${admin.name} ${admin.lastname}` }));
  if (result === "sent") return formResult({ status: "success", message: `Correo de prueba enviado a ${to}.`, values: formValues(formData) });
  return formResult({
    status: "error",
    message:
      result === "skipped"
        ? "El correo no está configurado: faltan SMTP_USER y SMTP_PASSWORD en el servidor."
        : "El servidor de correo rechazó el envío. Revisa la contraseña de aplicación y vuelve a intentarlo.",
    values: formValues(formData),
  });
}
