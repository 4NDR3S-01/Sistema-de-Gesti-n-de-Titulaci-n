"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { formResult, type FormState } from "@/lib/form-state";
import { assignTribunal, removeTribunal } from "@/lib/services/staff";
import { formValues, validationError } from "@/lib/validation";

// Las reglas viven en lib/services/staff.ts: las comparten la web y la app, y avisan por correo.

export async function createTribunalAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(staffRoles);
  let result;
  try {
    result = await assignTribunal(user, Object.fromEntries(formData));
  } catch (error) {
    console.error("Error al guardar tribunal", error);
    return formResult({
      status: "error",
      message: "No se pudo guardar el tribunal. Inténtalo de nuevo.",
      values: formValues(formData),
    });
  }
  if (!result.ok) {
    if (result.fields) return validationError(formData, result.fields);
    return formResult({ status: "error", message: result.message, values: formValues(formData) });
  }

  revalidatePath("/tribunales");
  revalidatePath("/panel");
  redirect("/tribunales?ok=asignado");
}

export async function deleteTribunalAction(id: number): Promise<void> {
  const user = await requireUser(staffRoles);
  await removeTribunal(user, id);
  revalidatePath("/tribunales");
  revalidatePath("/panel");
  redirect("/tribunales?ok=eliminado");
}
