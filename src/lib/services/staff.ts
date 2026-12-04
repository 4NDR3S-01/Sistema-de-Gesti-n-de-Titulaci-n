import "server-only";
import { staffRoles } from "@/lib/auth-roles";
import type { CurrentUser } from "@/lib/current-user";
import { pgErrorCode } from "@/lib/db";
import { deleteRegistration, revertApproval, reviewRegistration } from "@/lib/data/pat";
import { getStudentByUserId, updateStudentSelf } from "@/lib/data/students";
import { changeOwnPassword } from "@/lib/data/users";
import { notify } from "@/lib/notify";
import { failure, invalid, success, type ServiceResult } from "@/lib/services/result";
import { passwordChangeSchema, patReviewSchema, revertApprovalSchema, studentSelfSchema } from "@/lib/validation";

const isStaff = (user: CurrentUser) => (staffRoles as readonly string[]).includes(user.role);
const FORBIDDEN = failure(403, "forbidden", "No tienes permiso para esta acción.");

export async function review(user: CurrentUser, registrationId: number, input: Record<string, unknown>): Promise<ServiceResult<{ decision: "APPROVED" | "RETURNED" }>> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = patReviewSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const done = await reviewRegistration(registrationId, user.id, parsed.data.decision, parsed.data.observations);
  if (!done) return failure(409, "already_reviewed", "Este registro ya fue revisado o no está pendiente.");
  await notify.reviewed(registrationId, parsed.data.decision, parsed.data.observations);
  return success({ decision: parsed.data.decision });
}

/** Deshace una aprobación hecha por error (sin tribunal) y avisa a los estudiantes. */
export async function revertApprovalOf(user: CurrentUser, registrationId: number, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = revertApprovalSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const result = await revertApproval(registrationId, user.id, parsed.data.reason);
  if (result === "not_approved") return failure(409, "not_approved", "El registro ya no está aprobado.");
  if (result === "has_tribunal") return failure(409, "has_tribunal", "Primero anula su convocatoria o descarta el borrador del tribunal.");
  await notify.approvalReverted(registrationId, parsed.data.reason);
  return success();
}

/** Solo administración elimina un registro (por ejemplo, uno de prueba o uno duplicado). */
export async function removeRegistration(user: CurrentUser, registrationId: number): Promise<ServiceResult<{ title: string }>> {
  if (user.role !== "ADMIN") return failure(403, "forbidden", "Solo administración puede eliminar registros.");
  if (!Number.isInteger(registrationId) || registrationId <= 0) return failure(404, "not_found", "Registro no encontrado.");
  const deleted = await deleteRegistration(registrationId);
  if (!deleted) return failure(404, "not_found", "Registro no encontrado.");
  await notify.registrationDeleted(deleted.title, deleted.members);
  return success({ title: deleted.title });
}

/** Asignar y publicar en un paso (la app y el formulario anterior): mismas reglas que publicar. */
export { publish as assignTribunal, removeTribunal } from "@/lib/services/tribunals";

/** El estudiante actualiza sus datos personales (no su correo institucional). */
export async function updateOwnProfile(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  if (user.role !== "STUDENT") return FORBIDDEN;
  const student = await getStudentByUserId(user.id);
  if (!student) return failure(404, "no_profile", "Tu perfil académico aún no está registrado.");
  const parsed = studentSelfSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  try {
    await updateStudentSelf(user.id, parsed.data);
  } catch (error) {
    if (pgErrorCode(error) === "23505") return invalid({ cedula: ["Ya existe un estudiante con esa cédula."] });
    throw error;
  }
  return success();
}

export async function changePassword(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  const parsed = passwordChangeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const result = await changeOwnPassword(user.id, parsed.data.currentPassword, parsed.data.newPassword);
  if (result === "wrong-current") return invalid({ currentPassword: ["La contraseña actual no es correcta."] });
  if (result === "no-password") return failure(409, "no_password", "Tu cuenta no usa contraseña propia.");
  return success();
}
