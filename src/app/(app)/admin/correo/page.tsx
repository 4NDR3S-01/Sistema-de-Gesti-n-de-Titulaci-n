import type { Metadata } from "next";
import { sendTestMailAction, sendTestPushAction } from "@/app/(app)/admin/correo/actions";
import { TestMailForm, TestPushForm } from "@/components/test-mail-form";
import { Alert, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { mailStatus } from "@/lib/mail";
import { pushConfigured } from "@/lib/push";

export const metadata: Metadata = { title: "Correo" };

export default async function MailPage() {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const status = mailStatus();
  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Correo y notificaciones"
        description="Avisos automáticos del trámite por correo y en el celular: invitaciones, envíos, devoluciones, aprobaciones y tribunales."
      />
      <div className="stack">
        {status.configured ? (
          <Alert tone="success" title="El envío de correos está activo">
            Los avisos salen desde {status.sender}. Cada estudiante los recibe en su correo institucional y en el personal.
          </Alert>
        ) : (
          <Alert tone="warning" title="El envío de correos no está configurado">
            Agrega SMTP_USER y SMTP_PASSWORD en las variables del servidor. Mientras tanto, el sistema funciona sin enviar correos.
          </Alert>
        )}
        {pushConfigured() ? (
          <Alert tone="success" title="Las notificaciones en el celular están activas">
            Los mismos avisos llegan como notificación a la app de quienes iniciaron sesión en su teléfono.
          </Alert>
        ) : (
          <Alert tone="warning" title="Las notificaciones en el celular no están configuradas">
            Agrega FIREBASE_SERVICE_ACCOUNT (la clave de la cuenta de servicio de Firebase) en las variables del servidor.
          </Alert>
        )}
        <TestMailForm action={sendTestMailAction} />
        <TestPushForm action={sendTestPushAction} />
      </div>
    </>
  );
}
