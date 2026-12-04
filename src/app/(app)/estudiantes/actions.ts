"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { careerChangeBlocked, createStudent, getStudentById, updateStudentByStaff } from "@/lib/data/students";
import { resetUserPassword } from "@/lib/data/users";
import { studentDbError } from "@/lib/db-errors";
import { formResult, type FormState } from "@/lib/form-state";
import {
  passwordResetSchema,
  studentCreateSchema,
  studentStaffSchema,
  validationError,
} from "@/lib/validation";

export async function createStudentAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser(["ADMIN"]);

  const parsed = studentCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return validationError(formData, parsed.error.flatten().fieldErrors);
  }

  try {
    await createStudent(parsed.data);
  } catch (error) {
    return studentDbError(error, formData);
  }

  revalidatePath("/estudiantes");
  redirect("/estudiantes?ok=creado");
}

export async function updateStudentAction(
  studentId: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser(staffRoles);

  const parsed = studentStaffSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return validationError(formData, parsed.error.flatten().fieldErrors);
  }

  const blocked = await careerChangeBlocked(studentId, parsed.data.careerId);
  if (blocked) return validationError(formData, { careerId: [blocked] });

  let updated: boolean;
  try {
    updated = await updateStudentByStaff(studentId, parsed.data);
  } catch (error) {
    return studentDbError(error, formData);
  }
  if (!updated) {
    return formResult({ status: "error", message: "El estudiante ya no existe." });
  }

  revalidatePath("/estudiantes");
  revalidatePath(`/estudiantes/${studentId}/editar`);
  redirect("/estudiantes?ok=actualizado");
}

/**
 * Secretaría o administración restablece la contraseña de un estudiante que la olvidó (va a la
 * oficina con su cédula). Solo cambia la contraseña: no toca ningún otro dato.
 */
export async function resetStudentPasswordAction(
  studentId: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser(staffRoles);
  const parsed = passwordResetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(formData, parsed.error.flatten().fieldErrors);
  const student = await getStudentById(studentId);
  if (!student) return formResult({ status: "error", message: "El estudiante ya no existe." });
  await resetUserPassword(student.user_id, parsed.data.password);
  return formResult({
    status: "success",
    message: `Listo. Entrega la contraseña temporal a ${student.name} ${student.lastname} y pídele que la cambie en «Mi cuenta».`,
  });
}
