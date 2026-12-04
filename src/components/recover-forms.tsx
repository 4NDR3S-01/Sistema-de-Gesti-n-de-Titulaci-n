"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, KeyRound, Mail, MailCheck } from "lucide-react";
import { completeResetAction, requestResetAction } from "@/app/recuperar/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form-controls";
import { NewPasswordInput } from "@/components/new-password-input";
import { initialFormState } from "@/lib/form-state";

/** Paso 1: pedir el enlace con el correo institucional o la cédula. */
export function RequestResetForm({ initial }: { initial?: string }) {
  const [state, formAction] = useActionState(requestResetAction, initialFormState);
  const errors = state.errors ?? {};

  if (state.status === "success") {
    return (
      <div className="recover-done" role="status">
        <MailCheck aria-hidden="true" />
        <h2>Revisa tu correo</h2>
        <p>{state.message}</p>
        <Link className="btn btn-secondary btn-block" href="/">
          <ArrowLeft aria-hidden="true" /> Volver a iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <form className="recover-form" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      <Field
        label="Correo institucional o cédula"
        name="identifier"
        error={errors.identifier}
        hint="Estudiantes: @live.uleam.edu.ec o cédula. Personal: @uleam.edu.ec."
        required
      >
        <input
          id="identifier"
          name="identifier"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={state.values?.identifier ?? initial ?? ""}
          placeholder="usuario@live.uleam.edu.ec"
          required
          autoFocus
        />
      </Field>
      <SubmitButton className="btn btn-primary btn-block" pendingLabel="Enviando…">
        <Mail aria-hidden="true" /> Enviarme el enlace
      </SubmitButton>
      <Link className="link-button recover-back" href="/">
        <ArrowLeft aria-hidden="true" /> Volver a iniciar sesión
      </Link>
    </form>
  );
}

/** Paso 2: elegir la contraseña nueva desde el enlace del correo. */
export function CompleteResetForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(completeResetAction.bind(null, token), initialFormState);
  const errors = state.errors ?? {};
  return (
    <form className="recover-form" action={formAction} key={state.submittedAt} noValidate>
      <FormMessage state={state} />
      <Field label="Nueva contraseña" name="password" error={errors.password} required>
        <NewPasswordInput name="password" required invalid={Boolean(errors.password?.length)} />
      </Field>
      <Field label="Repite la nueva contraseña" name="confirmPassword" error={errors.confirmPassword} required>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton className="btn btn-primary btn-block" pendingLabel="Guardando…">
        <KeyRound aria-hidden="true" /> Guardar contraseña
      </SubmitButton>
    </form>
  );
}
