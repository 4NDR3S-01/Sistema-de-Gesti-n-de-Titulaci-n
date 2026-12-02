"use server";

import { requireUser } from "@/lib/current-user";
import { formResult, type FormState } from "@/lib/form-state";
import { appUrl, sendMail } from "@/lib/mail";
import { mailTemplates } from "@/lib/mail-templates";
import { findUserByEmail } from "@/lib/data/users";
import { countPushDevices, pushConfigured, sendPush } from "@/lib/push";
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

/** Administración envía una notificación de prueba a los teléfonos de un usuario. */
export async function sendTestPushAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const email = String(formData.get("pushTo") ?? "").trim();
  const user = email ? await findUserByEmail(email) : null;
  if (!user) {
    return formResult({ status: "error", message: "No hay ningún usuario con ese correo.", errors: { pushTo: ["Revisa el correo del usuario."] }, values: formValues(formData) });
  }
  if (!pushConfigured()) {
    return formResult({ status: "error", message: "Las notificaciones no están configuradas: falta FIREBASE_SERVICE_ACCOUNT.", values: formValues(formData) });
  }
  const devices = await countPushDevices(user.id);
  if (devices === 0) {
    return formResult({
      status: "error",
      message: `${user.name} no tiene teléfonos registrados. Debe abrir la app 1.8.0, iniciar sesión y aceptar el permiso de notificaciones.`,
      values: formValues(formData),
    });
  }
  await sendPush([user.id], {
    title: "Notificación de prueba",
    body: "Si ves esto, las notificaciones del sistema de titulación llegan a este teléfono.",
    href: user.role === "STUDENT" ? "/registro-pat-2" : "/panel",
  });
  return formResult({
    status: "success",
    message: `Notificación enviada a ${devices === 1 ? "1 teléfono" : `${devices} teléfonos`} de ${user.name} ${user.lastname}.`,
    values: formValues(formData),
  });
}
