"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CircleAlert, CircleCheck, Download, FileSpreadsheet, LoaderCircle, RotateCcw, Save, Upload } from "lucide-react";
import { previewImportAction, saveImportAction, type PreviewResult, type SaveResult } from "@/app/(app)/admin/importar/actions";
import { GROUP_SHEETS, type ImportGroup, type SheetKind } from "@/lib/import-rules";

type Preview = Extract<PreviewResult, { ok: true }>["preview"];
type Row = Preview[SheetKind][number];

const ALL_TABS: { kind: SheetKind; label: string }[] = [
  { kind: "docentes", label: "Docentes" },
  { kind: "horarios", label: "Horarios" },
  { kind: "estudiantes", label: "Estudiantes" },
];
const STATUS = {
  new: { label: "Se guardará", tone: "success" },
  skip: { label: "Ya existe", tone: "neutral" },
  error: { label: "Corregir", tone: "danger" },
} as const;
const PAGE = 60;

const count = (rows: Row[], status: Row["status"]) => rows.filter((row) => row.status === status).length;

/** Importación en dos pasos: revisar el archivo (no guarda) y confirmar (guarda solo las filas nuevas). */
const COPY = {
  docentes: {
    template: "Trae las hojas Docentes y Horarios, con listas para elegir el día y la hora de cada clase.",
  },
  estudiantes: {
    template: "Trae la hoja Estudiantes, con listas para elegir carrera, paralelo y periodo.",
  },
} as const;

export function ImportWizard({ group }: { group: ImportGroup }) {
  const TABS = ALL_TABS.filter((item) => GROUP_SHEETS[group].includes(item.kind));
  const initialTab = TABS[0].kind;
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saved, setSaved] = useState<Extract<SaveResult, { ok: true }>["counts"] | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<SheetKind>(initialTab);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [pending, start] = useTransition();
  const [step, setStep] = useState<"preview" | "save" | null>(null);

  const send = (action: "preview" | "save") => {
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    data.set("group", group);
    setError("");
    setStep(action);
    start(async () => {
      try {
        if (action === "preview") {
          const result = await previewImportAction(data);
          if (!result.ok) return setError(result.message);
          setPreview(result.preview);
          setShown(PAGE);
          // Se abre la primera hoja con filas (empezando por la pedida).
          const first = [tab, ...TABS.map((item) => item.kind)].find((kind) => result.preview[kind].length);
          if (first) setTab(first);
        } else {
          const result = await saveImportAction(data);
          if (!result.ok) return setError(result.message);
          setSaved(result.counts);
          setPreview(null);
        }
      } catch {
        setError("No hay conexión con el servidor. Inténtalo de nuevo.");
      }
    });
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setSaved(null);
    setError("");
  };

  if (saved) {
    const total = saved.docentes + saved.horarios + saved.estudiantes;
    return (
      <section className="panel-card import-done" aria-live="polite">
        <CircleCheck aria-hidden="true" />
        <h2>{total ? "Importación guardada" : "No había filas nuevas"}</h2>
        <p>
          {saved.docentes} {saved.docentes === 1 ? "docente" : "docentes"}, {saved.horarios} {saved.horarios === 1 ? "clase" : "clases"} y{" "}
          {saved.estudiantes} {saved.estudiantes === 1 ? "estudiante" : "estudiantes"}.
        </p>
        {saved.estudiantes ? (
          <p className="text-muted">
            Los estudiantes crean su contraseña con «¿Olvidaste tu contraseña?» en el inicio de sesión, usando su correo institucional.
          </p>
        ) : null}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={reset}>
            <RotateCcw aria-hidden="true" /> Importar otro archivo
          </button>
          {saved.docentes || saved.horarios ? (
            <Link className="btn btn-secondary" href="/docentes">
              Ver docentes
            </Link>
          ) : null}
          {saved.estudiantes ? (
            <Link className="btn btn-primary" href="/estudiantes">
              Ver estudiantes
            </Link>
          ) : null}
        </div>
      </section>
    );
  }

  const rows = preview?.[tab] ?? [];
  const visible = onlyErrors ? rows.filter((row) => row.status === "error") : rows;
  const toSave = preview ? TABS.reduce((total, item) => total + count(preview[item.kind], "new"), 0) : 0;
  const errors = preview ? TABS.reduce((total, item) => total + count(preview[item.kind], "error"), 0) : 0;

  return (
    <div className="stack">
      <section className="panel-card import-steps">
        <div className="import-step">
          <span className="import-step-number">1</span>
          <div>
            <h2>Descarga la plantilla</h2>
            <p className="text-muted">{COPY[group].template}</p>
          </div>
          <a className="btn btn-secondary" href={`/admin/importar/plantilla?tipo=${group}`} download>
            <Download aria-hidden="true" /> {group === "docentes" ? "Plantilla de docentes" : "Plantilla de estudiantes"}
          </a>
        </div>
        <div className="import-step">
          <span className="import-step-number">2</span>
          <div>
            <h2>Sube el archivo lleno</h2>
            <p className="text-muted">Primero se revisa: nada se guarda hasta que confirmes.</p>
          </div>
          <label className={`import-drop${file ? " has-file" : ""}`}>
            <FileSpreadsheet aria-hidden="true" />
            <span>{file ? file.name : "Elegir archivo .xlsx"}</span>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPreview(null);
                setError("");
              }}
            />
          </label>
          <button type="button" className="btn btn-primary" disabled={!file || pending} onClick={() => send("preview")}>
            {pending && step === "preview" ? <LoaderCircle className="spin" aria-hidden="true" /> : <Upload aria-hidden="true" />} Revisar
            archivo
          </button>
        </div>
        {error ? (
          <p className="modal-alert is-danger" role="alert">
            <CircleAlert aria-hidden="true" /> {error}
          </p>
        ) : null}
      </section>

      {preview ? (
        <section className="panel-card import-preview" aria-labelledby="preview-title">
          <header className="panel-card-head">
            <h2 id="preview-title">Revisión del archivo</h2>
            <span className="text-muted">
              {toSave} {toSave === 1 ? "fila nueva" : "filas nuevas"} · {errors} con errores
            </span>
          </header>
          {TABS.length > 1 ? (
            <div className="segmented import-tabs" role="tablist" aria-label="Hojas">
              {TABS.map((item) => {
                const sheet = preview[item.kind];
                return (
                  <button
                    key={item.kind}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.kind}
                    onClick={() => {
                      setTab(item.kind);
                      setShown(PAGE);
                    }}
                  >
                    {item.label}
                    <span className="segmented-count">{sheet.length}</span>
                    {count(sheet, "error") ? <span className="import-tab-errors">{count(sheet, "error")}</span> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          {rows.length ? (
            <>
              <div className="import-summary">
                <span className="is-success">{count(rows, "new")} se guardarán</span>
                <span>{count(rows, "skip")} ya existen</span>
                <span className="is-danger">{count(rows, "error")} por corregir</span>
                {count(rows, "error") ? (
                  <label className="check-inline">
                    <input type="checkbox" checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)} /> Solo las que
                    hay que corregir
                  </label>
                ) : null}
              </div>
              <ol className="import-rows">
                {visible.slice(0, shown).map((row) => {
                  const status = STATUS[row.status];
                  return (
                    <li key={row.line} className={`is-${row.status}`}>
                      <span className="import-line">Fila {row.line}</span>
                      <div>
                        <strong>{row.label}</strong>
                        {row.detail ? <small>{row.detail}</small> : null}
                        {row.messages.length ? (
                          <ul>
                            {row.messages.map((message) => (
                              <li key={message}>{message}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                      <span className={`badge badge-${status.tone}`}>{status.label}</span>
                    </li>
                  );
                })}
              </ol>
              {visible.length > shown ? (
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setShown((value) => value + PAGE)}>
                  Mostrar {Math.min(PAGE, visible.length - shown)} más de {visible.length - shown}
                </button>
              ) : null}
            </>
          ) : (
            <p className="text-muted import-empty">Esta hoja está vacía en el archivo.</p>
          )}
          <footer className="import-foot">
            <p className="text-muted">
              {errors
                ? "Las filas con errores no se guardan. Puedes guardar las demás ahora y subir luego el archivo corregido: lo que ya exista se omite."
                : "Todo está en orden."}
            </p>
            <button type="button" className="btn btn-primary" disabled={!toSave || pending} onClick={() => send("save")}>
              {pending && step === "save" ? <LoaderCircle className="spin" aria-hidden="true" /> : <Save aria-hidden="true" />}{" "}
              {toSave ? `Guardar ${toSave} ${toSave === 1 ? "fila nueva" : "filas nuevas"}` : "Nada nuevo para guardar"}
            </button>
          </footer>
        </section>
      ) : null}
    </div>
  );
}
