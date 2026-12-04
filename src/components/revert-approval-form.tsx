"use client";

import { useActionState } from "react";
import { Undo2 } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";

/** Deshacer una aprobación hecha por error (solo si aún no tiene tribunal). */
export function RevertApprovalForm({ action }: { action: (state: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <details className="revert-approval" open={Boolean(state.errors || state.message)}>
      <summary>¿Lo aprobaste por error?</summary>
      <form action={formAction} key={state.submittedAt} noValidate className="stack" style={{ gap: 10 }}>
        <FormMessage state={state} />
        <p className="text-muted" style={{ fontSize: 13 }}>
          Vuelve a «En revisión», se quita de «Por asignar» y se avisa a los estudiantes con el motivo.
        </p>
        <Field label="Motivo" name="reason" error={state.errors?.reason} required>
          <textarea id="reason" name="reason" rows={3} maxLength={1000} defaultValue={state.values?.reason ?? ""} />
        </Field>
        <SubmitButton className="btn btn-danger-ghost btn-sm" pendingLabel="Revirtiendo…">
          <Undo2 aria-hidden="true" /> Revertir aprobación
        </SubmitButton>
      </form>
    </details>
  );
}
