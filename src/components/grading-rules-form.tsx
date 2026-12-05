"use client";

import { useActionState } from "react";
import { updateGradingRulesAction } from "@/app/(app)/tribunales/resultados/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import type { GradingRules } from "@/lib/defense-grading";
import { initialFormState } from "@/lib/form-state";

/** Reglas de la nota (solo administración). Las actas ya emitidas conservan las suyas. */
export function GradingRulesForm({ rules }: { rules: GradingRules }) {
  const [state, action] = useActionState(updateGradingRulesAction, initialFormState);
  const errors = state.errors ?? {};
  const value = (name: keyof GradingRules) => state.values?.[name] ?? String(rules[name]).replace(".", ",");
  return (
    <form action={action} className="stack" style={{ gap: 14 }} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      <Field label="Peso del trabajo escrito (%)" name="writtenWeight" error={errors.writtenWeight} hint="El resto es la defensa oral.">
        <input id="writtenWeight" name="writtenWeight" inputMode="numeric" defaultValue={value("writtenWeight")} />
      </Field>
      <Field label="Nota mínima para aprobar" name="passGrade" error={errors.passGrade}>
        <input id="passGrade" name="passGrade" inputMode="decimal" defaultValue={value("passGrade")} />
      </Field>
      <Field label="Defensas permitidas" name="maxAttempts" error={errors.maxAttempts} hint="Contando la primera.">
        <input id="maxAttempts" name="maxAttempts" inputMode="numeric" defaultValue={value("maxAttempts")} />
      </Field>
      <div className="form-actions">
        <SubmitButton className="btn btn-secondary" pendingLabel="Guardando…">
          Guardar reglas
        </SubmitButton>
      </div>
    </form>
  );
}
