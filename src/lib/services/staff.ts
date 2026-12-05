import "server-only";
import { staffRoles } from "@/lib/auth-roles";
import type { CurrentUser } from "@/lib/current-user";
import { pgErrorCode, query } from "@/lib/db";
import { addEvent, deleteRegistration, revertApproval, reviewRegistration } from "@/lib/data/pat";
import { getStudentByUserId, updateStudentSelf } from "@/lib/data/students";
import { changeOwnPassword } from "@/lib/data/users";
import { notify } from "@/lib/notify";
import { failure, invalid, success, type ServiceResult } from "@/lib/services/result";
import { approvedConflictsOf } from "@/lib/services/topic-matches";
import { passwordChangeSchema, patReviewSchema, revertApprovalSchema, studentSelfSchema } from "@/lib/validation";

const isStaff = (user: CurrentUser) => (staffRoles as readonly string[]).includes(user.role);
const FORBIDDEN = failure(403, "forbidden", "No tienes permiso para esta acción.");

export async function review(
  user: CurrentUser,
  registrationId: number,
  input: Record<string, unknown>,
): Promise<ServiceResult<{ decision: "APPROVED" | "RETURNED" }>> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = patReviewSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  // Dos temas con el mismo propósito para la misma institución no se aprueban sin una razón escrita.
  const conflicts = parsed.data.decision === "APPROVED" ? await approvedConflictsOf(registrationId) : [];
  const reason = parsed.data.duplicateReason?.trim() ?? "";
  if (conflicts.length && reason.length < 15) {
    const titles = conflicts.map((topic) => `«${topic.title}»`).join(", ");
    return invalid({
      duplicateReason: [
        `Ya está aprobado un tema con el mismo propósito: ${titles}. Devuélvelo para que lo replanteen, o explica por qué se aprueban los dos (mínimo 15 caracteres).`,
      ],
    });
  }
  const done = await reviewRegistration(registrationId, user.id, parsed.data.decision, parsed.data.observations);
  if (!done) return failure(409, "already_reviewed", await whyNotPending(registrationId));
  if (conflicts.length) {
    const titles = conflicts.map((topic) => `«${topic.title}»`).join(", ");
    await addEvent(registrationId, user.id, "DUPLICATE_ACCEPTED", `Mismo propósito que ${titles}. Motivo: ${reason}`);
  }
  await notify.reviewed(registrationId, parsed.data.decision, parsed.data.observations);
  return success({ decision: parsed.data.decision });
}

/** Por qué ya no se puede revisar: otra persona lo revisó, el estudiante lo retiró o ya no existe. */
async function whyNotPending(registrationId: number): Promise<string> {
  const [row] = await query<{ status: string; reviewer: string | null; reviewed_at: string | null }>(
    `SELECT r.status, u.name || ' ' || u.lastname AS reviewer, to_char(r.reviewed_at AT TIME ZONE 'America/Guayaquil', 'DD/MM HH24:MI') AS reviewed_at
     FROM pat_registrations r LEFT JOIN users u ON u.id = r.reviewed_by WHERE r.id = $1`,
    [registrationId],
  );
  if (!row) return "Este registro ya no existe: administración lo eliminó.";
  if (row.status === "DRAFT") return "El estudiante retiró el envío para corregirlo. Volverá a tu bandeja cuando lo envíe de nuevo.";
  const decision = row.status === "APPROVED" ? "aprobó" : row.status === "RETURNED" ? "devolvió" : null;
  if (decision)
    return `${row.reviewer ?? "Otra persona"} ya lo ${decision}${row.reviewed_at ? ` (${row.reviewed_at})` : ""}. Recarga para ver cómo quedó.`;
  return "Este registro ya no está pendiente de revisión.";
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
