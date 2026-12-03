"use client";

import { useRef, useState } from "react";
import { CalendarPlus, Check, Clock, Copy, MapPin, Rss, X } from "lucide-react";
import { toast } from "@/components/toast";
import type { TribunalRow } from "@/lib/data/tribunals";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** Días que faltan (en Ecuador) para la fecha AAAA-MM-DD. */
function daysUntil(date: string): number {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

const plusOneHour = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/**
 * La defensa del estudiante: cuándo, dónde y con quién, cuánto falta y cómo llevarla a su
 * calendario de Google u Outlook (archivo .ics o suscripción que se actualiza sola).
 */
export function DefenseDetails({
  tribunal,
  downloadHref,
  subscribeUrl,
}: {
  tribunal: TribunalRow;
  /** Descarga del .ics («Agregar a mi calendario»). */
  downloadHref?: string;
  /** Enlace privado de suscripción (.ics que se actualiza). */
  subscribeUrl?: string;
}) {
  const [y, m, d] = tribunal.defense_date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const left = daysUntil(tribunal.defense_date);
  const countdown = left > 1 ? `Faltan ${left} días` : left === 1 ? "Es mañana" : left === 0 ? "Es hoy" : "Realizada";
  const tone = left < 0 ? "is-past" : left <= 3 ? "is-soon" : "";

  return (
    <div className="defense-hero">
      <div className="defense-hero-top">
        <div className="defense-date" aria-label={`${weekday} ${d} de ${MONTHS[m - 1]} de ${y}`}>
          <span className="defense-date-month">{MONTHS[m - 1]}</span>
          <span className="defense-date-day">{d}</span>
          <span className="defense-date-weekday">{weekday}</span>
        </div>
        <div className="defense-hero-info">
          <span className={`defense-countdown ${tone}`}>{countdown}</span>
          <p className="defense-hero-line">
            <Clock aria-hidden="true" /> {tribunal.defense_time} – {plusOneHour(tribunal.defense_time)}
          </p>
          <p className="defense-hero-line">
            <MapPin aria-hidden="true" /> {tribunal.place}
          </p>
        </div>
      </div>

      <ul className="defense-people">
        <li>
          <small>Preside</small>
          <strong>{tribunal.president}</strong>
        </li>
        <li>
          <small>Docente evaluador</small>
          <strong>{tribunal.member_one}</strong>
        </li>
        <li>
          <small>Docente evaluador</small>
          <strong>{tribunal.member_two}</strong>
        </li>
        <li>
          <small>Tutor/a, observador/a</small>
          <strong>{tribunal.tutor}</strong>
        </li>
      </ul>

      {(downloadHref || subscribeUrl) && left >= 0 ? (
        <div className="defense-actions">
          {downloadHref ? (
            <a className="btn btn-primary" href={downloadHref} download>
              <CalendarPlus aria-hidden="true" /> Agregar a mi calendario
            </a>
          ) : null}
          {subscribeUrl ? <SubscribeButton url={subscribeUrl} /> : null}
        </div>
      ) : null}

    </div>
  );
}

/** «Suscribirme»: ventana con el enlace personal y los pasos para Google Calendar y Outlook. */
export function SubscribeButton({ url, className = "btn btn-secondary" }: { url: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const webcal = url.replace(/^https?:/, "webcal:");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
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
        <Rss aria-hidden="true" /> Suscribirme
      </button>
      <dialog ref={dialog} className="confirm-dialog subscribe-dialog" aria-labelledby="subscribe-title">
        <div className="subscribe-body">
          <div className="subscribe-head">
            <h2 id="subscribe-title">Suscríbete a tu calendario de defensa</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.close()} aria-label="Cerrar">
              <X aria-hidden="true" />
            </button>
          </div>
          <p className="text-muted">
            Agrega este enlace una sola vez: si secretaría cambia la fecha, la hora o el lugar, tu calendario se actualiza solo
            (Google tarda unas horas; Outlook, de 1 a 3 horas). Es personal: no lo compartas.
          </p>
          <div className="subscribe-link">
            <input readOnly value={url} aria-label="Enlace de tu calendario" onFocus={(event) => event.currentTarget.select()} />
            <button type="button" className="btn btn-primary" onClick={copy}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <div className="subscribe-steps">
            <section>
              <h3>Google Calendar</h3>
              <ol>
                <li>
                  Abre <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noreferrer">este enlace</a>{" "}
                  y confirma «Añadir».
                </li>
                <li>O en Google Calendar: «Otros calendarios» → «+» → «Desde URL» y pega el enlace.</li>
              </ol>
            </section>
            <section>
              <h3>Outlook</h3>
              <ol>
                <li>En Outlook: «Agregar calendario» → «Suscribirse desde la web».</li>
                <li>Pega el enlace, ponle un nombre y elige «Importar».</li>
              </ol>
            </section>
          </div>
        </div>
      </dialog>
    </>
  );
}
