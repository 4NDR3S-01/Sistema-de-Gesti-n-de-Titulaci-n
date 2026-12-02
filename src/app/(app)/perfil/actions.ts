"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/current-user";
import { getStudentByUserId, updateStudentSelf } from "@/lib/data/students";
import { studentDbError } from "@/lib/db-errors";
import { formResult, type FormState } from "@/lib/form-state";
import { profileComplete } from "@/lib/profile-rules";
import { editPersonal } from "@/lib/services/pat-student";
import { formValues, studentSelfSchema, validationError } from "@/lib/validation";

/** Si vino desde el PAT y ya tiene todo, vuelve al registro. */
async function backToPat(userId: number, formData: FormData) {
  if (formData.get("volver") !== "pat") return;
  const student = await getStudentByUserId(userId);
  if (student && profileComplete(student)) redirect("/registro-pat-2?ok=datos");
}

/** El estudiante actualiza su contacto; cédula, nombres, carrera y datos académicos solo los cambia secretaría. */
export async function updateOwnProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser(["STUDENT"]);

  const parsed = studentSelfSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return validationError(formData, parsed.error.flatten().fieldErrors);
  }

  try {
    await updateStudentSelf(user.id, parsed.data);
  } catch (error) {
    return studentDbError(error, formData);
  }

  // "layout" refresca también el nombre que muestra el encabezado.
  revalidatePath("/", "layout");
  await backToPat(user.id, formData);
  return formResult({
    status: "success",
    message: "Tus datos se actualizaron correctamente.",
    values: formValues(formData),
  });
}

/** Datos del formato PAT (nacimiento, residencia, discapacidad, NEE). */
export async function updateFormatDataAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(["STUDENT"]);
  const result = await editPersonal(user, Object.fromEntries(formData));
  if (!result.ok) {
    return formResult({ status: "error", message: result.message, errors: result.fields, values: formValues(formData) });
  }
  revalidatePath("/perfil");
  revalidatePath("/registro-pat-2");
  await backToPat(user.id, formData);
  return formResult({ status: "success", message: "Tus datos del formato se guardaron.", values: formValues(formData) });
}
