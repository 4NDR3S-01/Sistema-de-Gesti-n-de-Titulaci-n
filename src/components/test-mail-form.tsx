"use client";

import { useActionState } from "react";
import { BellRing, Send } from "lucide-react";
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

/** Envío de una notificación de prueba al celular de un usuario (Administración → Correo). */
export function TestPushForm({ action }: { action: (state: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form className="form-card" action={formAction} noValidate>
      <FormMessage state={state} />
      <div className="form-grid">
        <Field label="Enviar una notificación de prueba al celular de" name="pushTo" error={state.errors?.pushTo} hint="Correo con el que esa persona inició sesión en la app." required>
          <input id="pushTo" name="pushTo" type="email" defaultValue={state.values?.pushTo ?? ""} required placeholder="usuario@live.uleam.edu.ec" />
        </Field>
      </div>
      <div className="form-actions">
        <SubmitButton pendingLabel="Enviando…">
          <BellRing aria-hidden="true" /> Enviar notificación
        </SubmitButton>
      </div>
    </form>
  );
}
