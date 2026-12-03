"use client";

import { useRef, useState } from "react";
import { CalendarPlus, Check, ChevronRight, Copy, X } from "lucide-react";
import { toast } from "@/components/toast";

type Props = {
  /** Archivo .ics (se agrega una vez; no se actualiza). */
  download: string;
  /** Enlaces de un solo evento (si no hay enlace de suscripción). */
  google: string;
  outlook: string;
  /** Enlace personal de suscripción: el calendario se actualiza solo. */
  subscribe: string | null;
  className?: string;
};

/**
 * «Agregar a mi calendario»: un solo botón que abre las opciones, cada una lleva directo a su
 * calendario. Con Google u Outlook queda suscrito: si secretaría cambia la fecha, se actualiza solo.
 */
export function CalendarButton({ download, google, outlook, subscribe, className = "btn btn-primary" }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const webcal = subscribe?.replace(/^https?:/, "webcal:");
  const options = [
    {
      key: "google",
      name: "Google Calendar",
      hint: subscribe ? "Se actualiza solo si secretaría cambia algo." : "Se abre con la defensa ya llena.",
      href: webcal ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` : google,
    },
    {
      key: "outlook",
      name: "Outlook",
      hint: subscribe ? "Correo institucional. Se actualiza solo." : "Se abre con la defensa ya llena.",
      href: subscribe
        ? `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(subscribe)}&name=${encodeURIComponent("Defensa de titulación")}`
        : outlook,
    },
  ];

  const copy = async () => {
    if (!subscribe) return;
    try {
      await navigator.clipboard.writeText(subscribe);
      setCopied(true);
      toast("Enlace copiado. Pégalo en tu calendario.");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast("No se pudo copiar: selecciona el enlace y cópialo a mano.", { tone: "error" });
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
        <CalendarPlus aria-hidden="true" /> Agregar a mi calendario
      </button>
      <dialog ref={dialog} className="confirm-dialog subscribe-dialog" aria-labelledby="calendar-title">
        <div className="subscribe-body">
          <div className="subscribe-head">
            <h2 id="calendar-title">Agregar a mi calendario</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()} aria-label="Cerrar">
              <X aria-hidden="true" />
            </button>
          </div>
          <p className="text-muted">Elige el calendario que usas. Te lleva directo para confirmar.</p>
          <ul className="calendar-options">
            {options.map((option) => (
              <li key={option.key}>
                <a href={option.href} target="_blank" rel="noreferrer" onClick={() => dialog.current?.close()}>
                  <span className={`calendar-logo is-${option.key}`} aria-hidden="true">
                    {option.key === "google" ? "G" : "O"}
                  </span>
                  <span>
                    <strong>{option.name}</strong>
                    <small>{option.hint}</small>
                  </span>
                  <ChevronRight aria-hidden="true" />
                </a>
              </li>
            ))}
            <li>
              <a href={download} download onClick={() => dialog.current?.close()}>
                <span className="calendar-logo is-file" aria-hidden="true">
                  <CalendarPlus />
                </span>
                <span>
                  <strong>Otro calendario (Apple, Samsung…)</strong>
                  <small>Descarga el archivo y ábrelo. Si la defensa cambia, vuelve a agregarla.</small>
                </span>
                <ChevronRight aria-hidden="true" />
              </a>
            </li>
          </ul>
          {subscribe ? (
            <details className="calendar-manual">
              <summary>Prefiero pegar el enlace a mano</summary>
              <div className="subscribe-link">
                <input readOnly value={subscribe} aria-label="Enlace de tu calendario" onFocus={(event) => event.currentTarget.select()} />
                <button type="button" className="btn btn-secondary" onClick={copy}>
                  {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
              <small className="text-muted">
                En Google Calendar: «Otros calendarios», «+», «Desde URL». En Outlook: «Agregar calendario», «Suscribirse desde la web».
                El enlace es personal: no lo compartas.
              </small>
            </details>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
