import "server-only";
import type { CurrentUser } from "@/lib/current-user";
import { countRegistrationsByStatus, getPatDetailForStudent } from "@/lib/data/pat";
import { getStudentByUserId } from "@/lib/data/students";
import { listApprovedWithoutTribunal } from "@/lib/data/tribunals";
import { studentNotifications, type AppNotification } from "@/lib/notification-rules";
import { canSubmit } from "@/lib/pat-rules";
import { profileComplete } from "@/lib/profile-rules";

export type { AppNotification } from "@/lib/notification-rules";

/** Lo que requiere la atención del usuario ahora mismo (se calcula, no se almacena). */
export async function getNotifications(user: CurrentUser): Promise<AppNotification[]> {
  if (user.role !== "STUDENT") {
    const [counts, withoutTribunal] = await Promise.all([
      countRegistrationsByStatus(),
      listApprovedWithoutTribunal(),
    ]);
    const items: AppNotification[] = [];
    if (counts.PENDING > 0) {
      items.push({
        id: "pending",
        title: `${counts.PENDING} ${counts.PENDING === 1 ? "registro por revisar" : "registros por revisar"}`,
        detail: "Registros PAT 2 enviados por los estudiantes.",
        href: "/aprobacion-pat-2?estado=PENDING",
        tone: "warning",
      });
    }
    if (withoutTribunal.length > 0) {
      items.push({
        id: "tribunal",
        title: `${withoutTribunal.length} ${withoutTribunal.length === 1 ? "tema espera tribunal" : "temas esperan tribunal"}`,
        detail: "Temas aprobados sin convocatoria a la defensa.",
        href: "/tribunales",
        tone: "info",
      });
    }
    return items;
  }

  const student = await getStudentByUserId(user.id);
  if (!student) {
    return [
      {
        id: "no-profile",
        title: "Tu perfil académico no está registrado",
        detail: "Pide a secretaría que registre tus datos de estudiante.",
        href: "/panel",
        tone: "warning",
      },
    ];
  }

  const detail = await getPatDetailForStudent(student.id);
  if (!detail) return studentNotifications({ profileComplete: profileComplete(student), registration: null });
  const { registration: r, members, membership, scans, requirements } = detail;
  const leader = members.find((member) => member.role === "LEADER");
  const me = members.find((member) => member.student_id === student.id);
  const partner = members.find((member) => member.student_id !== student.id);
  return studentNotifications({
    profileComplete: profileComplete(student),
    registration: {
      status: r.status,
      participationType: r.participation_type,
      role: membership.role,
      myStatus: membership.status,
      leaderName: leader?.name ?? "Tu compañero/a",
      partner: partner ? { name: partner.name, status: partner.status } : null,
      mySigned: Boolean(me?.signature) || scans.some((scan) => scan.student_id === student.id),
      canSubmit: canSubmit(requirements),
      observations: r.observations,
      hasTribunal: r.has_tribunal,
    },
  });
}
