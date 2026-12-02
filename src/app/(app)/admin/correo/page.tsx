import type { Metadata } from "next";
import { sendTestMailAction } from "@/app/(app)/admin/correo/actions";
import { TestMailForm } from "@/components/test-mail-form";
import { Alert, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { mailStatus } from "@/lib/mail";

export const metadata: Metadata = { title: "Correo" };

export default async function MailPage() {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const status = mailStatus();
  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Correo"
        description="Avisos automáticos del trámite: invitaciones, envíos, devoluciones, aprobaciones y tribunales."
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
        <TestMailForm action={sendTestMailAction} />
      </div>
    </>
  );
}
