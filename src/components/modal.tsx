"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Ventana (modal) del sistema: título, cierre con Esc, con la X o tocando fuera. El cierre no se
 * propaga: una ventana dentro de otra (confirmar) no cierra la de afuera.
 */
export function Modal({
  open,
  onClose,
  eyebrow,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={`confirm-dialog app-modal${wide ? " is-wide" : ""}`}
      onClose={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onCancel={(event) => event.stopPropagation()}
      onClick={(event) => {
        // Tocar el fondo oscuro (fuera de la ventana) la cierra.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      {open ? (
        <div className="app-modal-body">
          <header className="propose-head">
            <div>
              {eyebrow ? <p className="page-eyebrow">{eyebrow}</p> : null}
              <h2>{title}</h2>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()} aria-label="Cerrar">
              <X aria-hidden="true" />
            </button>
          </header>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
