"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { NewPasswordInput } from "@/components/new-password-input";
import { initialFormState, type FormState } from "@/lib/form-state";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** Secretaría restablece la contraseña de un estudiante que la olvidó. Solo cambia la contraseña. */
export function ResetPasswordForm({ action, studentName }: { action: Action; studentName: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <section className="panel-card" aria-labelledby="reset-title">
      <header className="panel-card-head">
        <h2 id="reset-title">Restablecer contraseña</h2>
      </header>
      <form action={formAction} className="panel-card-body stack reset-form" key={state.submittedAt}>
        <p className="text-muted">
          Si {studentName} olvidó su contraseña, verifica su cédula y escribe una temporal. Se cerrarán sus sesiones abiertas en la web y en
          la app; pídele que la cambie en «Mi cuenta».
        </p>
        <FormMessage state={state} />
        <Field label="Contraseña temporal" name="password" error={state.errors?.password} required>
          <NewPasswordInput name="password" required invalid={Boolean(state.errors?.password?.length)} />
        </Field>
        <div>
          <SubmitButton className="btn btn-secondary" pendingLabel="Restableciendo…">
            <KeyRound aria-hidden="true" /> Restablecer contraseña
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
