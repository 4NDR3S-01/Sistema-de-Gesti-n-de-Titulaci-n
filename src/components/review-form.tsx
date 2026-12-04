"use client";

import { useActionState, useRef, useState } from "react";
import { ArrowRight, CircleCheck, Plus, Undo2 } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";
import { QUICK_OBSERVATIONS } from "@/lib/review-rules";

export function ReviewForm({
  action,
  nextId,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  /** Siguiente registro pendiente: permite «Guardar y revisar el siguiente». */
  nextId: number | null;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [decision, setDecision] = useState(state.values?.decision ?? "");
  const text = useRef<HTMLTextAreaElement>(null);
  const errors = state.errors ?? {};

  // Agrega una observación frecuente al texto (en su propia línea) y deja seguir escribiendo.
  const addObservation = (value: string) => {
    const area = text.current;
    if (!area) return;
    const current = area.value.trimEnd();
    if (current.includes(value)) return;
    area.value = current ? `${current}\n${value}` : value;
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
    <form className="review-form" action={formAction} key={state.submittedAt} noValidate>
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
        />
      </Field>

      {decision === "RETURNED" ? (
        <div className="quick-observations" aria-label="Observaciones frecuentes">
          <small className="text-muted">Toca para agregar una observación frecuente:</small>
          {QUICK_OBSERVATIONS.map((value) => (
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
