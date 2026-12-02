"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";

/** Envío de un correo de prueba (Administración → Correo). */
export function TestMailForm({ action }: { action: (state: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form className="form-card" action={formAction} noValidate>
      <FormMessage state={state} />
      <div className="form-grid">
        <Field label="Enviar un correo de prueba a" name="to" error={state.errors?.to} hint="Puede ser cualquier correo; revisa también la carpeta de spam." required>
          <input id="to" name="to" type="email" defaultValue={state.values?.to ?? ""} required placeholder="nombre@ejemplo.com" />
        </Field>
      </div>
      <div className="form-actions">
        <SubmitButton pendingLabel="Enviando…">
          <Send aria-hidden="true" /> Enviar prueba
        </SubmitButton>
      </div>
    </form>
  );
}
