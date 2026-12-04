"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { formResult, type FormState } from "@/lib/form-state";
import { removeRegistration, revertApprovalOf, review } from "@/lib/services/staff";
import { validationError } from "@/lib/validation";

export async function reviewPatAction(
  registrationId: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const reviewer = await requireUser(staffRoles);
  // La misma regla que usa la app: guarda la decisión y avisa por correo a los estudiantes.
  const result = await review(reviewer, registrationId, Object.fromEntries(formData));
  if (!result.ok) {
    if (result.fields) return validationError(formData, result.fields);
    return formResult({
      status: "error",
      message: result.code === "already_reviewed" ? "Este registro ya fue revisado por otra persona." : result.message,
    });
  }

  revalidatePath("/aprobacion-pat-2");
  revalidatePath("/tribunales");
  revalidatePath("/panel");
  const ok = result.data.decision === "APPROVED" ? "aprobado" : "devuelto";
  // «Guardar y revisar el siguiente»: pasa directo al próximo registro pendiente.
  const next = Number(formData.get("next"));
  if (formData.get("then") === "next" && Number.isInteger(next) && next > 0) redirect(`/aprobacion-pat-2/${next}?ok=${ok}`);
  redirect(`/aprobacion-pat-2?ok=${ok}`);
}

/** Administración elimina el registro (cualquier estado). Pide escribir ELIMINAR en la ventana. */
export async function deleteRegistrationAction(registrationId: number): Promise<void> {
  const admin = await requireUser(["ADMIN"]);
  const result = await removeRegistration(admin, registrationId);
  revalidatePath("/aprobacion-pat-2");
  revalidatePath("/tribunales");
  revalidatePath("/panel");
  redirect(`/aprobacion-pat-2?${result.ok ? "ok=eliminado" : "error=no-eliminado"}`);
}

/** Deshace una aprobación hecha por error (sin tribunal). */
export async function revertApprovalAction(registrationId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(staffRoles);
  const result = await revertApprovalOf(user, registrationId, Object.fromEntries(formData));
  if (!result.ok) {
    if (result.fields) return validationError(formData, result.fields);
    return formResult({ status: "error", message: result.message });
  }
  revalidatePath("/aprobacion-pat-2");
  revalidatePath("/tribunales");
  revalidatePath("/panel");
  redirect(`/aprobacion-pat-2/${registrationId}?ok=revertido`);
}
