import "server-only";
import { staffRoles } from "@/lib/auth-roles";
import type { CurrentUser } from "@/lib/current-user";
import { pgErrorCode } from "@/lib/db";
import { deleteRegistration, revertApproval, reviewRegistration } from "@/lib/data/pat";
import { getStudentByUserId, updateStudentSelf } from "@/lib/data/students";
import { createTribunal, deleteTribunal } from "@/lib/data/tribunals";
import { changeOwnPassword } from "@/lib/data/users";
import { notify } from "@/lib/notify";
import { listTeachers } from "@/lib/data/teachers";
import { findTeacher } from "@/lib/teacher-rules";
import { failure, invalid, success, type ServiceResult } from "@/lib/services/result";
import { passwordChangeSchema, patReviewSchema, revertApprovalSchema, studentSelfSchema, tribunalSchema } from "@/lib/validation";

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
  if (result === "has_tribunal") return failure(409, "has_tribunal", "Primero anula la convocatoria de su tribunal.");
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

export async function assignTribunal(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  // La app envía booleanos; el esquema espera "on" como un checkbox HTML.
  const normalized = Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, value === true ? "on" : value === false ? undefined : value]),
  );
  const parsed = tribunalSchema.safeParse(normalized);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  // Los docentes se eligen del catálogo: se guardan con su nombre oficial.
  const catalog = await listTeachers({ onlyActive: true });
  const fields = ["tutor", "president", "memberOne", "memberTwo"] as const;
  const unknown = Object.fromEntries(
    fields.filter((field) => !findTeacher(catalog, parsed.data[field])).map((field) => [field, ["Elige un docente del catálogo."]]),
  );
  if (Object.keys(unknown).length) return invalid(unknown);
  for (const field of fields) parsed.data[field] = findTeacher(catalog, parsed.data[field])!.name;
  try {
    if (!(await createTribunal(parsed.data, user.id))) {
      return invalid({ registrationId: ["El tema de este estudiante no está aprobado."] });
    }
  } catch (error) {
    if (pgErrorCode(error) === "23505") return invalid({ registrationId: ["Este estudiante ya tiene un tribunal asignado."] });
    throw error;
  }
  await notify.tribunalAssigned(parsed.data.registrationId);
  return success();
}

export async function removeTribunal(user: CurrentUser, id: number): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const registrationId = await deleteTribunal(id, user.id);
  if (registrationId) await notify.tribunalRemoved(registrationId);
  return success();
}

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
