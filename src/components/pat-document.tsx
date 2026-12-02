"use client";

import { useRef, useState } from "react";
import { Download, Eye, X } from "lucide-react";

/** Agrega un parámetro a la ruta de un documento conservando los que ya tiene. */
function withParam(href: string, key: string, value: string) {
  return `${href}${href.includes("?") ? "&" : "?"}${key}=${value}`;
}

/**
 * Ver un PDF dentro del sistema, sin descargarlo, con «Descargar» aparte. El PDF lo genera
 * el servidor (/api/pat/[id]/pdf o /escaneado), el mismo que usa la app móvil.
 */
export function PdfViewerButton({
  href,
  title,
  label = "Ver formato",
  className = "btn btn-secondary",
  showDownload = true,
}: {
  href: string;
  title: string;
  label?: string;
  className?: string;
  showDownload?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // El iframe se carga solo al abrir: no genera el PDF hasta que se pide.
  const [open, setOpen] = useState(false);
  const download = withParam(href, "descargar", "1");

  return (
    <>
      <span className="pdf-actions">
        <button
          type="button"
          className={className}
          onClick={() => {
            setOpen(true);
            dialog.current?.showModal();
          }}
        >
          <Eye aria-hidden="true" /> {label}
        </button>
        {showDownload && (
          <a className="btn btn-ghost" href={download} download title="Descargar el PDF">
            <Download aria-hidden="true" />
            <span className="sr-only">Descargar</span>
          </a>
        )}
      </span>
      <dialog ref={dialog} className="pdf-dialog" onClose={() => setOpen(false)} aria-label={title}>
        <header className="pdf-dialog-head">
          <strong>{title}</strong>
          <span className="pdf-dialog-actions">
            <a className="btn btn-secondary btn-sm" href={download} download>
              <Download aria-hidden="true" /> Descargar
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()}>
              <X aria-hidden="true" /> Cerrar
            </button>
          </span>
        </header>
        {open && <iframe className="pdf-dialog-frame" src={href} title={title} />}
        <p className="pdf-dialog-fallback">
          ¿No se ve el documento? <a href={href} target="_blank" rel="noreferrer">Ábrelo en una pestaña nueva</a>.
        </p>
      </dialog>
    </>
  );
}

/** Formato PAT-04-F-002 de un integrante (por defecto, el del estudiante que lo mira). */
export function PatPdfButton({
  registrationId,
  studentId,
  unsigned = false,
  className,
  label,
}: {
  registrationId: number;
  /** Para el personal: copia de este integrante. */
  studentId?: number;
  /** Sin firmas: para imprimir y firmar a mano. */
  unsigned?: boolean;
  className?: string;
  label?: string;
}) {
  const params = [studentId ? `integrante=${studentId}` : "", unsigned ? "firmas=0" : ""].filter(Boolean).join("&");
  return (
    <PdfViewerButton
      href={`/api/pat/${registrationId}/pdf${params ? `?${params}` : ""}`}
      title={unsigned ? "Formato PAT-04-F-002 sin firmas" : "Formato PAT-04-F-002"}
      label={label ?? (unsigned ? "Ver formato para firmar" : "Ver formato")}
      className={className}
    />
  );
}
