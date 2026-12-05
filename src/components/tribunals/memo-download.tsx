"use client";

import { useMemo, useState } from "react";
import { FileDown, Info, X } from "lucide-react";
import { Field } from "@/components/form-controls";
import { SearchSelect, type SearchOption } from "@/components/search-select";
import type { BoardTeacher } from "@/lib/tribunal-board";
import {
  careerLine,
  emptyMemoInput,
  MEMO_ROLES,
  MEMO_FIELD_HELP,
  nextMemoNumber,
  normalizeMemoInput,
  teacherLine,
  validateMemoInput,
  type MemoErrors,
  type MemoInput,
  type MemoInputKey,
} from "@/lib/tribunal-memo-rules";

const STORAGE_KEY = "convocatoria-memorandum-numeros";

/** Números ya generados en este equipo (número → tribunal), para no repetir uno en otra defensa. */
type History = { last: string | null; used: Record<string, number> };

function loadHistory(): History {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<History>;
    return { last: typeof saved.last === "string" ? saved.last : null, used: saved.used ?? {} };
  } catch {
    return { last: null, used: {} };
  }
}

const ROLE_OPTIONS: SearchOption[] = MEMO_ROLES.map((role) => ({ value: role, label: role }));

/**
 * Descarga el memorándum de convocatoria (Word, plantilla de la comisión) de una defensa.
 * El formulario empieza vacío en cada defensa; solo se recuerda el último número generado
 * para sugerir el siguiente y avisar si un número ya se usó en otra defensa.
 */
export function MemoDownload({ tribunalId, defenseDate, today, teachers, careers, missing }: {
  tribunalId: number;
  defenseDate: string | null;
  today: string;
  /** Docentes activos del catálogo: de aquí se elige quién firma. */
  teachers: BoardTeacher[];
  /** Carreras activas del catálogo. */
  careers: string[];
  /** Qué le falta al tribunal para poder generar la convocatoria (vacío si está completo). */
  missing: string[];
}) {
  const [input, setInput] = useState<MemoInput>({ ...emptyMemoInput, memoDate: today });
  const [chosenCareers, setChosenCareers] = useState<string[]>([]);
  const signerOptions = useMemo<SearchOption[]>(
    () =>
      teachers.map((teacher) => {
        const line = teacherLine(teacher.name, teacher.title);
        return { value: line, label: line, detail: teacher.title };
      }),
    [teachers],
  );
  const catalogs = useMemo(
    () => ({ signers: signerOptions.map((option) => option.value), careers }),
    [signerOptions, careers],
  );
  const careerOptions = careers
    .filter((career) => !chosenCareers.includes(career))
    .map((career) => ({ value: career, label: career }));
  const [errors, setErrors] = useState<MemoErrors>({});
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Solo se muestra al abrir una defensa (en el navegador), así que se lee lo guardado de entrada.
  const [history, setHistory] = useState<History>(() =>
    typeof window === "undefined" ? { last: null, used: {} } : loadHistory(),
  );

  function check(next: MemoInput): MemoErrors {
    const found = validateMemoInput(next, defenseDate, catalogs);
    const number = normalizeMemoInput(next).number;
    const owner = history.used[number];
    if (!found.number && owner !== undefined && owner !== tribunalId) {
      found.number = "Ya generaste otra convocatoria con este número. Usa el siguiente.";
    }
    return found;
  }

  function setCareers(list: string[]) {
    setChosenCareers(list);
    set("signerCareer", careerLine(list));
  }

  function set(key: MemoInputKey, value: string) {
    const next = { ...input, [key]: value };
    setInput(next);
    // Después del primer intento, los avisos se actualizan mientras se escribe.
    if (checked) setErrors(check(next));
  }

  async function download(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    setFailure(null);
    const found = check(input);
    setErrors(found);
    if (Object.keys(found).length) return;

    const clean = normalizeMemoInput(input);
    const params = new URLSearchParams({
      numero: clean.number,
      fecha: clean.memoDate,
      firma: clean.signerName,
      cargo: clean.signerRole,
      carrera: clean.signerCareer,
      elaborado: clean.preparedBy,
    });
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/tribunals/${tribunalId}/convocatoria?${params}`);
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: { message?: string; fields?: Partial<Record<MemoInputKey, string[]>> };
        } | null;
        const fields = body?.error?.fields ?? {};
        setErrors(Object.fromEntries(Object.entries(fields).map(([key, messages]) => [key, messages?.[0]])));
        setFailure(body?.error?.message ?? "No se pudo generar la convocatoria.");
        return;
      }
      const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "Convocatoria.docx";
      const url = URL.createObjectURL(await response.blob());
      Object.assign(document.createElement("a"), { href: url, download: name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const next = { last: clean.number, used: { ...history.used, [clean.number]: tribunalId } };
      setHistory(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setFailure("No se pudo generar la convocatoria. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  }

  if (missing.length) {
    return <small className="text-muted">Para la convocatoria (Word) falta: {missing.join(", ")}.</small>;
  }

  const id = (key: MemoInputKey) => `memo-${tribunalId}-${key}`;
  const openPicker = (element: HTMLInputElement) => {
    try {
      element.showPicker?.();
    } catch {
      // Algunos navegadores solo lo permiten tras un clic: queda el icono del calendario.
    }
  };
  const hint = (key: MemoInputKey) => {
    const help = MEMO_FIELD_HELP[key];
    return help.example ? `${help.hint} Ej.: «${help.example}»` : help.hint;
  };
  const suggested = history.last ? nextMemoNumber(history.last) : null;

  return (
    <details className="memo-download">
      <summary className="btn btn-secondary btn-sm">
        <FileDown aria-hidden="true" /> Convocatoria (Word)
      </summary>
      <form onSubmit={download} noValidate>
        <p className="memo-download-note">
          <Info aria-hidden="true" />
          El tribunal, el tutor, el estudiante, el tema y la fecha, hora y lugar de la defensa se llenan solos. Aquí solo
          van los datos del memorándum.
        </p>

        <Field label={MEMO_FIELD_HELP.number.label} name={id("number")} required error={errors.number ? [errors.number] : undefined} hint={hint("number")}>
          <input
            id={id("number")}
            maxLength={60}
            autoComplete="off"
            value={input.number}
            aria-invalid={Boolean(errors.number)}
            onChange={(event) => set("number", event.target.value)}
          />
        </Field>
        {suggested && !input.number ? (
          <button type="button" className="btn btn-ghost btn-sm memo-download-suggest" onClick={() => set("number", suggested)}>
            El último que generaste fue {history.last}: usar {suggested}
          </button>
        ) : null}

        <Field label={MEMO_FIELD_HELP.memoDate.label} name={id("memoDate")} required error={errors.memoDate ? [errors.memoDate] : undefined} hint={hint("memoDate")}>
          <input
            id={id("memoDate")}
            type="date"
            max={defenseDate ?? undefined}
            value={input.memoDate}
            aria-invalid={Boolean(errors.memoDate)}
            // Al tocar la casilla se despliega el calendario (no solo con el icono).
            onClick={(event) => openPicker(event.currentTarget)}
            onFocus={(event) => openPicker(event.currentTarget)}
            onChange={(event) => set("memoDate", event.target.value)}
          />
        </Field>

        <Field label={MEMO_FIELD_HELP.signerName.label} name={id("signerName")} required error={errors.signerName ? [errors.signerName] : undefined} hint={hint("signerName")}>
          <SearchSelect
            id={id("signerName")}
            name="firma"
            options={signerOptions}
            value={input.signerName}
            onChange={(option) => set("signerName", option?.value ?? "")}
            placeholder="Busca al docente por nombre"
            emptyText="Ningún docente coincide. Agrégalo en Docentes."
            invalid={Boolean(errors.signerName)}
          />
        </Field>

        <Field label={MEMO_FIELD_HELP.signerRole.label} name={id("signerRole")} required error={errors.signerRole ? [errors.signerRole] : undefined} hint={hint("signerRole")}>
          <SearchSelect
            id={id("signerRole")}
            name="cargo"
            options={ROLE_OPTIONS}
            value={input.signerRole}
            onChange={(option) => set("signerRole", option?.value ?? "")}
            placeholder="Elige el cargo"
            emptyText="Ningún cargo coincide."
            invalid={Boolean(errors.signerRole)}
          />
        </Field>

        <Field label={MEMO_FIELD_HELP.signerCareer.label} name={id("signerCareer")} required error={errors.signerCareer ? [errors.signerCareer] : undefined} hint={hint("signerCareer")}>
          <SearchSelect
            id={id("signerCareer")}
            name="carrera"
            options={careerOptions}
            value=""
            onChange={(option) => option && setCareers([...chosenCareers, option.value])}
            placeholder={chosenCareers.length ? "Agregar otra carrera" : "Elige la carrera"}
            emptyText={careers.length ? "No quedan más carreras." : "No hay carreras activas en el catálogo."}
            invalid={Boolean(errors.signerCareer)}
          />
        </Field>
        {chosenCareers.length ? (
          <div className="memo-download-careers">
            <span>Saldrá: «{careerLine(chosenCareers)}»</span>
            <ul>
              {chosenCareers.map((career) => (
                <li key={career}>
                  {career}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Quitar ${career}`}
                    onClick={() => setCareers(chosenCareers.filter((item) => item !== career))}
                  >
                    <X aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <Field label={MEMO_FIELD_HELP.preparedBy.label} name={id("preparedBy")} required error={errors.preparedBy ? [errors.preparedBy] : undefined} hint={hint("preparedBy")}>
          <input
            id={id("preparedBy")}
            maxLength={150}
            autoComplete="off"
            value={input.preparedBy}
            aria-invalid={Boolean(errors.preparedBy)}
            onChange={(event) => set("preparedBy", event.target.value)}
          />
        </Field>

        {failure ? (
          <p className="field-error" role="alert">
            {failure}
          </p>
        ) : checked && Object.keys(errors).length ? (
          <p className="field-error" role="alert">
            Corrige los campos marcados para generar la convocatoria.
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          <FileDown aria-hidden="true" /> {busy ? "Generando…" : "Descargar Word"}
        </button>
      </form>
    </details>
  );
}
