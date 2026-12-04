import type { MemberStatus, PatStatus } from "@/lib/pat-rules";

export type AppNotification = {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: "info" | "warning" | "danger" | "success";
};

/** Lo que el sistema sabe del estudiante para decirle qué le toca hacer. */
export type StudentSituation = {
  profileComplete: boolean;
  registration: {
    status: PatStatus;
    participationType: "INDIVIDUAL" | "GRUPAL";
    role: "LEADER" | "MEMBER";
    myStatus: MemberStatus;
    leaderName: string;
    /** El otro integrante (null si no hay o rechazó). */
    partner: { name: string; status: MemberStatus } | null;
    /** Firmó o subió su escaneado. */
    mySigned: boolean;
    canSubmit: boolean;
    observations: string | null;
    hasTribunal: boolean;
  } | null;
};

const PAT = "/registro-pat-2";

/**
 * Avisos del estudiante, en orden de importancia: siempre le dicen qué paso le toca
 * ahora. Los usa la campana de la web y la lista de la app.
 */
export function studentNotifications({ profileComplete, registration: r }: StudentSituation): AppNotification[] {
  const items: AppNotification[] = [];
  if (!profileComplete) {
    items.push({
      id: "profile",
      title: "Completa tus datos en «Mis datos»",
      detail: "Son obligatorios para registrar tu PAT y aparecen en tu formato oficial.",
      href: "/perfil?volver=pat",
      tone: "warning",
    });
  }

  if (!r) {
    if (profileComplete) {
      items.push({ id: "start", title: "Registra tu tema de titulación", detail: "Tus datos están completos: ya puedes empezar tu registro PAT.", href: PAT, tone: "info" });
    }
    return items;
  }

  if (r.myStatus === "INVITED") {
    return [
      ...items,
      { id: "invitation", title: `${r.leaderName} te invitó a su trabajo`, detail: "Revisa la propuesta y acepta o rechaza la invitación.", href: PAT, tone: "warning" },
    ];
  }

  switch (r.status) {
    case "PENDING":
      return [...items, { id: "pending", title: "Tu registro está en revisión", detail: "Secretaría lo revisará; te avisaremos por correo.", href: PAT, tone: "info" }];
    case "APPROVED":
      return [
        ...items,
        r.hasTribunal
          ? { id: "approved", title: "Tienes convocatoria a la defensa", detail: "Revisa la fecha, la hora, el lugar y tu tribunal.", href: "/mi-defensa", tone: "success" }
          : { id: "approved", title: "Tu tema fue aprobado", detail: "Secretaría asignará tu tribunal de defensa.", href: "/mi-defensa", tone: "success" },
      ];
    case "RETURNED":
      items.push({ id: "returned", title: "Te devolvieron el registro", detail: r.observations ?? "Revisa las observaciones de secretaría.", href: PAT, tone: "danger" });
      break;
    default:
      break;
  }

  const group = r.participationType === "GRUPAL";
  const teamReady = !group || r.partner?.status === "ACCEPTED";
  if (group && r.role === "LEADER" && !r.partner) {
    items.push({ id: "teammate", title: "Invita a tu compañero/a", detail: "Tu registro es en pareja y aún no tiene compañero/a.", href: PAT, tone: "warning" });
  } else if (group && r.partner?.status === "INVITED") {
    items.push({ id: "waiting-teammate", title: `Esperando a que ${r.partner.name} acepte`, detail: "Las firmas se habilitan cuando el equipo está completo.", href: PAT, tone: "info" });
  }

  if (teamReady && !r.mySigned) {
    items.push({ id: "signature", title: "Falta tu firma", detail: "Firma tu formato o sube tu escaneado para poder enviarlo.", href: PAT, tone: "info" });
  }
  if (r.canSubmit) {
    items.push(
      r.role === "LEADER"
        ? { id: "ready", title: "Tu registro está listo para enviar", detail: "Envíalo a revisión cuando quieras.", href: PAT, tone: "success" }
        : { id: "ready-member", title: "El registro está listo", detail: `${r.leaderName} lo enviará a revisión.`, href: PAT, tone: "success" },
    );
  }
  return items;
}
