import type { AppRole } from "@/lib/auth-roles";
import type { PatExtraData } from "@/lib/pat-options";
import { personalDataComplete, type PatStatus } from "@/lib/pat-rules";

type MemberRef = { student_id: number; user_id: number; role: "LEADER" | "MEMBER" };

export type CopyResult = { ok: true; studentId: number } | { ok: false; status: number; code: string; message: string };

const forbidden: CopyResult = { ok: false, status: 403, code: "forbidden", message: "No tienes acceso a este registro." };

/**
 * Copia del formato (o escaneado) que puede ver quien la pide. Cada estudiante presenta su
 * propio formato: un integrante solo ve la suya; secretaría elige el integrante (por defecto,
 * el autor) y no ve borradores.
 */
export function copyFor(
  members: MemberRef[],
  status: PatStatus,
  user: { id: number; role: AppRole },
  requested: string | null,
): CopyResult {
  const requestedId = requested ? Number(requested) : null;
  if (user.role === "STUDENT") {
    const own = members.find((member) => member.user_id === user.id);
    if (!own || (requestedId !== null && requestedId !== own.student_id)) return forbidden;
    return { ok: true, studentId: own.student_id };
  }
  if (status === "DRAFT") return forbidden;
  if (requestedId === null) {
    const leader = members.find((member) => member.role === "LEADER") ?? members[0];
    return leader ? { ok: true, studentId: leader.student_id } : forbidden;
  }
  return members.some((member) => member.student_id === requestedId)
    ? { ok: true, studentId: requestedId }
    : { ok: false, status: 404, code: "not_found", message: "Ese integrante no pertenece al registro." };
}

/** Lo que un estudiante ve de su compañero/a: nombre, contacto institucional y estado; nada personal. */
export function teammateView<T extends { signature?: string | null; extra_data?: PatExtraData | null }>(member: T) {
  const allowed = ["id", "registration_id", "student_id", "user_id", "role", "status", "name", "lastname", "email", "career", "faculty", "signed_at", "invited_at", "responded_at"] as const;
  const view: Record<string, unknown> = {};
  for (const key of allowed) if (key in member) view[key] = (member as Record<string, unknown>)[key];
  return {
    ...view,
    signed: Boolean(member.signature),
    data_complete: personalDataComplete(member.extra_data),
  };
}
