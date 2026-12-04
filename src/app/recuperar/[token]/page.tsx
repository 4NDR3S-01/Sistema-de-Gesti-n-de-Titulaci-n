import type { Metadata } from "next";
import Link from "next/link";
import { CompleteResetForm } from "@/components/recover-forms";
import { Alert } from "@/components/ui";
import { resetLinkOwner } from "@/lib/services/password-reset";

export const metadata: Metadata = { title: "Nueva contraseña", referrer: "no-referrer" };

export default async function NewPasswordPage(props: PageProps<"/recuperar/[token]">) {
  const { token } = await props.params;
  const owner = await resetLinkOwner(token);
  if (!owner) {
    return (
      <>
        <div className="login-card-heading">
          <h1>El enlace ya no sirve</h1>
        </div>
        <Alert tone="warning" title="Enlace usado o vencido">
          Cada enlace sirve una sola vez y dura 30 minutos. Si pediste varios, solo vale el último.
        </Alert>
        <Link className="btn btn-primary btn-block" href="/recuperar">
          Pedir un enlace nuevo
        </Link>
      </>
    );
  }
  return (
    <>
      <div className="login-card-heading">
        <h1>Hola, {owner.name.split(" ")[0]}</h1>
        <p>Elige tu nueva contraseña. Al guardarla se cerrarán tus sesiones abiertas en otros equipos y en la app.</p>
      </div>
      <CompleteResetForm token={token} />
    </>
  );
}
