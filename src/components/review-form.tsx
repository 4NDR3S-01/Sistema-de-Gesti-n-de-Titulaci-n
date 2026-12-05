"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, CircleCheck, Plus, Undo2 } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";
import { QUICK_OBSERVATIONS, SAME_PURPOSE_OBSERVATION } from "@/lib/review-rules";

export function ReviewForm({
  action,
  nextId,
  registrationId,
  conflicts = [],
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  /** Siguiente registro pendiente: permite «Guardar y revisar el siguiente». */
  nextId: number | null;
  /** Para guardar en el equipo lo que se va escribiendo (si la sesión vence, no se pierde). */
  registrationId: number;
  /** Temas ya aprobados con el mismo propósito: aprobar este pide justificarlo. */
  conflicts?: { id: number; title: string }[];
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [decision, setDecision] = useState(state.values?.decision ?? "");
  const text = useRef<HTMLTextAreaElement>(null);
  const errors = state.errors ?? {};
  const storageKey = `revision-observaciones-${registrationId}`;
  const [restored, setRestored] = useState(false);

  // Si se cerró la página o venció la sesión a medio escribir, se recupera el texto.
  useEffect(() => {
    const area = text.current;
    const saved = window.localStorage.getItem(storageKey);
    if (area && saved && !area.value.trim()) {
      area.value = saved;
      setRestored(true);
    }
  }, [storageKey, state.submittedAt]);
  const remember = () => {
    const value = text.current?.value.trim() ?? "";
    if (value) window.localStorage.setItem(storageKey, value);
    else window.localStorage.removeItem(storageKey);
  };

  // Agrega una observación frecuente al texto (en su propia línea) y deja seguir escribiendo.
  const addObservation = (value: string) => {
    const area = text.current;
    if (!area) return;
    const current = area.value.trimEnd();
    if (current.includes(value)) return;
    area.value = current ? `${current}\n${value}` : value;
    remember();
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
  };

  const label =
    decision === "RETURNED" ? (
      <>
        <Undo2 aria-hidden="true" /> Devolver registro
      </>
    ) : decision === "APPROVED" ? (
      <>
        <CircleCheck aria-hidden="true" /> Aprobar tema
      </>
    ) : (
      "Guardar decisión"
    );

  return (
    <form
      className="review-form"
      action={formAction}
      key={state.submittedAt}
      noValidate
      onSubmit={() => window.localStorage.removeItem(storageKey)}
    >
      <FormMessage state={state} />
      {nextId ? <input type="hidden" name="next" value={nextId} /> : null}
      <div className="field" role="radiogroup" aria-label="Decisión">
        <label className="choice is-success">
          <input type="radio" name="decision" value="APPROVED" checked={decision === "APPROVED"} onChange={() => setDecision("APPROVED")} />
          <span>
            <strong>Aprobar tema</strong>
            <small>Se crea el proyecto de titulación y queda en «Por asignar» de Tribunales.</small>
          </span>
        </label>
        <label className="choice is-danger">
          <input type="radio" name="decision" value="RETURNED" checked={decision === "RETURNED"} onChange={() => setDecision("RETURNED")} />
          <span>
            <strong>Devolver para corrección</strong>
            <small>Los estudiantes podrán editar y reenviar su registro.</small>
          </span>
        </label>
        {errors.decision?.length ? <span className="field-error">{errors.decision[0]}</span> : null}
      </div>

      {decision === "APPROVED" && conflicts.length ? (
        <div className="duplicate-guard">
          <p>
            <strong>Ya está aprobado un tema con el mismo propósito</strong>
            {conflicts.map((topic) => `«${topic.title}»`).join(", ")}. Para aprobar los dos, explica por qué no chocan (por ejemplo, otro
            alcance u otra área de la institución). Quedará en el historial.
          </p>
          <Field label="Por qué se aprueban los dos" name="duplicateReason" error={errors.duplicateReason} required>
            <textarea
              id="duplicateReason"
              name="duplicateReason"
              rows={3}
              maxLength={500}
              defaultValue={state.values?.duplicateReason ?? ""}
            />
          </Field>
        </div>
      ) : errors.duplicateReason?.length ? (
        <p className="field-error">{errors.duplicateReason[0]}</p>
      ) : null}

      <Field
        label="Observaciones"
        name="observations"
        error={errors.observations}
        hint={decision === "RETURNED" ? "Obligatorias: indica qué deben corregir." : "Opcional al aprobar."}
        required={decision === "RETURNED"}
      >
        <textarea
          ref={text}
          id="observations"
          name="observations"
          rows={5}
          maxLength={2000}
          defaultValue={state.values?.observations ?? ""}
          onChange={remember}
        />
      </Field>

      {restored ? <small className="text-muted">Recuperamos lo que habías escrito en este equipo.</small> : null}

      {decision === "RETURNED" ? (
        <div className="quick-observations" aria-label="Observaciones frecuentes">
          <small className="text-muted">Toca para agregar una observación frecuente:</small>
          {(conflicts.length ? [SAME_PURPOSE_OBSERVATION, ...QUICK_OBSERVATIONS] : QUICK_OBSERVATIONS).map((value) => (
            <button key={value} type="button" className="chip" onClick={() => addObservation(value)}>
              <Plus aria-hidden="true" /> {value}
            </button>
          ))}
        </div>
      ) : null}

      <SubmitButton
        className={`btn btn-block ${decision === "RETURNED" ? "btn-danger" : decision === "APPROVED" ? "btn-success" : "btn-primary"}`}
        pendingLabel="Guardando…"
      >
        {label}
      </SubmitButton>
      {nextId && decision ? (
        <button type="submit" name="then" value="next" className="btn btn-ghost btn-block">
          Guardar y revisar el siguiente <ArrowRight aria-hidden="true" />
        </button>
      ) : null}
    </form>
  );
}
