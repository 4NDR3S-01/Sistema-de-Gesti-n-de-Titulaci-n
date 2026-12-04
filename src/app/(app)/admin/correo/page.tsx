import type { Metadata } from "next";
import { BellRing, Mail } from "lucide-react";
import { sendTestMailAction, sendTestPushAction } from "@/app/(app)/admin/correo/actions";
import { TestMailForm, TestPushForm } from "@/components/test-mail-form";
import { Badge, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/current-user";
import { mailStatus } from "@/lib/mail";
import { pushConfigured } from "@/lib/push";

export const metadata: Metadata = { title: "Correo y notificaciones" };

export default async function MailPage() {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(["ADMIN"]);
  const mail = mailStatus();
  const push = pushConfigured();

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Correo y notificaciones"
        description="Avisos automáticos de cada paso del trámite: invitaciones, envíos, devoluciones, aprobaciones y tribunales."
      />
      <div className="channel-grid">
        <section className="panel-card" aria-labelledby="channel-mail">
          <header className="panel-card-head">
            <h2 id="channel-mail" className="channel-title">
              <Mail aria-hidden="true" /> Correo
            </h2>
            <Badge tone={mail.configured ? "success" : "warning"}>{mail.configured ? "Activo" : "Sin configurar"}</Badge>
          </header>
          <div className="panel-card-body stack" style={{ gap: 18 }}>
            <p className="text-muted channel-text">
              {mail.configured
                ? `Los avisos salen desde ${mail.sender}. Cada estudiante los recibe en su correo institucional y en el personal.`
                : "Agrega SMTP_USER y SMTP_PASSWORD en las variables del servidor. Mientras tanto, el sistema funciona sin enviar correos."}
            </p>
            <TestMailForm action={sendTestMailAction} />
          </div>
        </section>

        <section className="panel-card" aria-labelledby="channel-push">
          <header className="panel-card-head">
            <h2 id="channel-push" className="channel-title">
              <BellRing aria-hidden="true" /> Notificaciones en el celular
            </h2>
            <Badge tone={push ? "success" : "warning"}>{push ? "Activo" : "Sin configurar"}</Badge>
          </header>
          <div className="panel-card-body stack" style={{ gap: 18 }}>
            <p className="text-muted channel-text">
              {push
                ? "Los mismos avisos llegan como notificación a la app de quienes iniciaron sesión en su teléfono y aceptaron el permiso."
                : "Agrega FIREBASE_SERVICE_ACCOUNT (la clave de la cuenta de servicio de Firebase) en las variables del servidor."}
            </p>
            <TestPushForm action={sendTestPushAction} />
          </div>
        </section>
      </div>
    </>
  );
}
