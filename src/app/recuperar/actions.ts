"use server";

import { redirect } from "next/navigation";
import { formResult, type FormState } from "@/lib/form-state";
import { completePasswordReset, requestPasswordReset } from "@/lib/services/password-reset";

export async function requestResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await requestPasswordReset(Object.fromEntries(formData));
  if (!result.ok) {
    return formResult({
      status: "error",
      message: result.message,
      errors: result.fields,
      values: { identifier: String(formData.get("identifier") ?? "") },
    });
  }
  return formResult({ status: "success", message: result.data.message });
}

export async function completeResetAction(token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const result = await completePasswordReset(token, Object.fromEntries(formData));
  if (!result.ok) {
    // Nunca se devuelven contraseñas al formulario.
    const fields = result.fields ?? {};
    return formResult({ status: "error", message: fields.form?.[0] ?? result.message, errors: fields });
  }
  redirect("/?password=updated");
}
