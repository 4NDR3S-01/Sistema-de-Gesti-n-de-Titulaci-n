import Image from "next/image";
import type { ReactNode } from "react";

/** Página sencilla y pública para recuperar la contraseña. */
export default function RecoverLayout({ children }: { children: ReactNode }) {
  return (
    <main className="recover-page">
      <div className="login-card recover-card">
        <Image
          className="login-card-logo"
          src="/brand/uleam-logo.png"
          alt="Uleam, Universidad Laica Eloy Alfaro de Manabí"
          width={796}
          height={231}
          preload
        />
        {children}
      </div>
    </main>
  );
}
