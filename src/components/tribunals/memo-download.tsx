"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";

const STORAGE_KEY = "convocatoria-memorandum";

type Saved = { number: string; signer: string; role: string; careers: Record<string, string>; preparedBy: string };

const empty: Saved = { number: "", signer: "", role: "Miembro de Comisión Académica", careers: {}, preparedBy: "" };

/** Uleam-FCVT-CA-2026-2-16 → Uleam-FCVT-CA-2026-2-17: el siguiente número tras descargar. */
export function nextMemoNumber(number: string): string {
  const match = /^(.*?)(\d+)$/.exec(number.trim());
  return match ? `${match[1]}${String(Number(match[2]) + 1).padStart(match[2].length, "0")}` : number;
}

function load(): Saved {
  try {
    return { ...empty, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Saved>) };
  } catch {
    return empty;
  }
}

/**
 * Descarga el memorándum de convocatoria (Word, plantilla de la comisión) de una defensa.
 * Recuerda en este equipo el número siguiente, la firma y quién elabora, para no reescribirlos.
 */
export function MemoDownload({ tribunalId, career, today, missing }: {
  tribunalId: number;
  career: string;
  today: string;
  /** Qué le falta al tribunal para poder generar la convocatoria (vacío si está completo). */
  missing: string[];
}) {
  // Solo se muestra al abrir una defensa (en el navegador), así que se lee lo guardado de entrada.
  const [saved, setSaved] = useState<Saved>(() => (typeof window === "undefined" ? empty : load()));
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const careerLine = saved.careers[career] ?? `Carrera ${career}`;
  const update = (patch: Partial<Saved>) => setSaved((current) => ({ ...current, ...patch }));

  async function download(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const params = new URLSearchParams({
      numero: saved.number,
      fecha: date,
      firma: saved.signer,
      cargo: saved.role,
      carrera: careerLine,
      elaborado: saved.preparedBy,
    });
    try {
      const response = await fetch(`/api/v1/tribunals/${tribunalId}/convocatoria?${params}`);
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        setError(body?.error?.message ?? "No se pudo generar la convocatoria.");
        return;
      }
      const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "Convocatoria.docx";
      const url = URL.createObjectURL(await response.blob());
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const next = { ...saved, number: nextMemoNumber(saved.number), careers: { ...saved.careers, [career]: careerLine } };
      setSaved(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setError("No se pudo generar la convocatoria. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  }

  if (missing.length) {
    return (
      <small className="text-muted">
        Para la convocatoria (Word) falta: {missing.join(", ")}.
      </small>
    );
  }

  const id = (name: string) => `memo-${tribunalId}-${name}`;
  return (
    <details className="memo-download">
      <summary className="btn btn-secondary btn-sm">
        <FileDown aria-hidden="true" /> Convocatoria (Word)
      </summary>
      <form onSubmit={download}>
        <div className="field">
          <label className="field-label" htmlFor={id("numero")}>
            Nro. de memorándum
          </label>
          <input
            id={id("numero")}
            required
            maxLength={200}
            placeholder="Uleam-FCVT-CA-2026-2-16"
            value={saved.number}
            onChange={(event) => update({ number: event.target.value })}
          />
          <small className="field-hint">Al descargar se sugiere el siguiente número.</small>
        </div>
        <div className="field">
          <label className="field-label" htmlFor={id("fecha")}>
            Fecha del memorándum
          </label>
          <input id={id("fecha")} type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={id("firma")}>
            Firma (nombre con títulos)
          </label>
          <input
            id={id("firma")}
            required
            maxLength={200}
            placeholder="Ing. Paola Alcivar Vaca, Mg."
            value={saved.signer}
            onChange={(event) => update({ signer: event.target.value })}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={id("cargo")}>
            Cargo de quien firma
          </label>
          <input
            id={id("cargo")}
            required
            maxLength={200}
            value={saved.role}
            onChange={(event) => update({ role: event.target.value })}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={id("carrera")}>
            Carrera bajo el cargo
          </label>
          <input
            id={id("carrera")}
            required
            maxLength={200}
            value={careerLine}
            onChange={(event) => update({ careers: { ...saved.careers, [career]: event.target.value } })}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={id("elaborado")}>
            Elaborado por
          </label>
          <input
            id={id("elaborado")}
            required
            maxLength={200}
            placeholder="Diana Saltos"
            value={saved.preparedBy}
            onChange={(event) => update({ preparedBy: event.target.value })}
          />
        </div>
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          <FileDown aria-hidden="true" /> {busy ? "Generando…" : "Descargar Word"}
        </button>
      </form>
    </details>
  );
}
