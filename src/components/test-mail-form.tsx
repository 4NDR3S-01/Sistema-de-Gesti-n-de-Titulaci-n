"use client";

import { useActionState } from "react";
import { BellRing, Send } from "lucide-react";
import { FormMessage, SubmitButton } from "@/components/form-controls";
import { initialFormState, type FormState } from "@/lib/form-state";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** Campo de correo con su botón: en computador, uno al lado del otro; en el celular, apilados. */
function TestSendForm({
  action,
  name,
  label,
  hint,
  placeholder,
  button,
  icon: Icon,
}: {
  action: Action;
  name: string;
  label: string;
  hint: string;
  placeholder: string;
  button: string;
  icon: typeof Send;
}) {
  const [state, formAction] = useActionState(action, initialFormState);
  const error = state.errors?.[name]?.[0];
  return (
    <form className="test-send" action={formAction} noValidate>
      <FormMessage state={state} />
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <div className="test-send-row">
        <input
          id={name}
          name={name}
          type="email"
          defaultValue={state.values?.[name] ?? ""}
          required
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={`${name}-hint`}
        />
        <SubmitButton pendingLabel="Enviando…">
          <Icon aria-hidden="true" /> {button}
        </SubmitButton>
      </div>
      <span id={`${name}-hint`} className={error ? "field-error" : "field-hint"}>
        {error ?? hint}
      </span>
    </form>
  );
}

/** Correo de prueba (Administración → Correo y notificaciones). */
export function TestMailForm({ action }: { action: Action }) {
  return (
    <TestSendForm
      action={action}
      name="to"
      label="Enviar un correo de prueba a"
      hint="Puede ser cualquier correo. Si no llega en un minuto, revisa la carpeta de correo no deseado."
      placeholder="nombre@ejemplo.com"
      button="Enviar prueba"
      icon={Send}
    />
  );
}

/** Notificación de prueba al celular de un usuario. */
export function TestPushForm({ action }: { action: Action }) {
  return (
    <TestSendForm
      action={action}
      name="pushTo"
      label="Enviar una notificación de prueba al celular de"
      hint="El correo con el que esa persona inició sesión en la app."
      placeholder="usuario@live.uleam.edu.ec"
      button="Enviar notificación"
      icon={BellRing}
    />
  );
}
