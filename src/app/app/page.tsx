import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { Download, ShieldCheck, Smartphone } from "lucide-react";
import { appRelease } from "@/lib/app-release";

export const metadata: Metadata = {
  title: "App para Android | Titulación ULEAM",
  description: "Descarga la app de titulación de la ULEAM para Android.",
};

/** Dirección pública de esta página, para el QR. */
async function pageUrl() {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}/app`;
}

export default async function AppDownloadPage() {
  const release = appRelease;
  const available = Boolean(release.downloadUrl);
  // SVG generado aquí mismo a partir de nuestra propia URL: no lleva contenido de terceros.
  const qr = await QRCode.toString(await pageUrl(), { type: "svg", margin: 1, color: { dark: "#14212e", light: "#ffffff" } });

  return (
    <div className="app-page">
      <header className="app-page-header">
        <span>Uleam · Titulación</span>
        <Link href="/">Volver al inicio de sesión</Link>
      </header>
      <main className="app-page-main">
        <section className="app-card" aria-labelledby="app-title">
          <div className="app-card-body">
            <div className="app-card-heading">
              <span className="app-icon" aria-hidden="true">
                <Smartphone />
              </span>
              <div>
                <h1 id="app-title">Titulación ULEAM para Android</h1>
                <p className="text-muted">
                  {available
                    ? `Versión ${release.version} · ${release.sizeMb.toLocaleString("es-EC")} MB · Android 8 o superior`
                    : "Muy pronto disponible"}
                </p>
              </div>
            </div>
            <p className="app-card-lead">
              Registra tu tema, firma desde la pantalla, escanea tu cédula y sigue tu revisión. Usa la misma cuenta y los
              mismos datos que en la web.
            </p>
            {available ? (
              <a className="btn btn-primary app-download" href={release.downloadUrl} download>
                <Download aria-hidden="true" /> Descargar APK
              </a>
            ) : (
              <p className="form-note">La primera versión se está preparando. Mientras tanto, usa la web.</p>
            )}
            <div className="app-steps">
              <h2>Cómo instalarla</h2>
              <ol>
                <li>Descarga el archivo en tu celular.</li>
                <li>Ábrelo y, si Android lo pide, permite «Instalar apps desconocidas» para tu navegador.</li>
                <li>Entra con tu correo @live.uleam.edu.ec o tu cédula.</li>
              </ol>
            </div>
            {available && (
              <p className="app-integrity">
                <ShieldCheck aria-hidden="true" />
                <span>
                  Descarga la app solo desde esta página. Para verificar que el archivo no fue alterado, su huella SHA-256
                  es <code>{release.sha256}</code>
                </span>
              </p>
            )}
          </div>
          <aside className="app-qr" aria-label="Código QR para abrir esta página en el celular">
            <div className="app-qr-code" role="img" aria-label="Código QR de esta página" dangerouslySetInnerHTML={{ __html: qr }} />
            <p>
              <strong>Escanéalo con tu celular</strong>
            </p>
            <p className="text-muted">Te lleva a esta misma página para descargar la app.</p>
          </aside>
        </section>
      </main>
    </div>
  );
}
