import type { Metadata } from "next";
import { RequestResetForm } from "@/components/recover-forms";
import { searchParam } from "@/components/ui";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default async function RecoverPage(props: PageProps<"/recuperar">) {
  const cuenta = searchParam((await props.searchParams).cuenta);
  return (
    <>
      <div className="login-card-heading">
        <h1>Recuperar contraseña</h1>
        <p>Te enviaremos un enlace a tu correo institucional para que elijas una contraseña nueva.</p>
      </div>
      <RequestResetForm initial={cuenta} />
    </>
  );
}
