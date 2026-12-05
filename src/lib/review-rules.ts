/**
 * Ayudas para que secretaría revise un registro PAT 2 rápido y sin errores: lista de verificación,
 * aviso de reenvío y observaciones frecuentes (los temas parecidos están en topic-similarity). Sin base de datos: se prueba sola.
 */
import { countWords, isComplexivo, PROPOSAL_MAX_WORDS, PROPOSAL_MIN_WORDS, type PatExtraData } from "@/lib/pat-options";
import { eventLabels, personalDataComplete } from "@/lib/pat-rules";

export type CheckState = "ok" | "warning" | "error";
export type CheckItem = { key: string; label: string; state: CheckState; detail?: string };

type ChecklistInput = {
  approvalOption: string;
  problem: string | null;
  requestedTutor: string | null;
  /** El tutor solicitado existe en el catálogo con su título. */
  tutorHasTitle: boolean;
  members: { name: string; extra: PatExtraData | null; signed: boolean; scanned: boolean }[];
};

/** Lo que secretaría comprobaría a mano, ya comprobado. */
export function reviewChecklist(input: ChecklistInput): CheckItem[] {
  const items: CheckItem[] = [];
  if (!isComplexivo(input.approvalOption)) {
    const words = countWords(input.problem);
    items.push(
      words > PROPOSAL_MAX_WORDS
        ? { key: "words", label: "Propuesta", state: "error", detail: `${words} palabras: supera el máximo de ${PROPOSAL_MAX_WORDS}.` }
        : words < PROPOSAL_MIN_WORDS
          ? {
              key: "words",
              label: "Propuesta",
              state: "warning",
              detail: `${words} palabras: menos de las ${PROPOSAL_MIN_WORDS} sugeridas.`,
            }
          : { key: "words", label: "Propuesta", state: "ok", detail: `${words} palabras.` },
    );
    items.push(
      !input.requestedTutor
        ? { key: "tutor", label: "Tutor/a", state: "warning", detail: "No sugirieron tutor/a." }
        : input.tutorHasTitle
          ? { key: "tutor", label: "Tutor/a", state: "ok", detail: input.requestedTutor }
          : { key: "tutor", label: "Tutor/a", state: "warning", detail: `${input.requestedTutor} no está en el catálogo de docentes.` },
    );
  }
  const incomplete = input.members.filter((member) => !personalDataComplete(member.extra));
  items.push(
    incomplete.length
      ? {
          key: "data",
          label: "Datos de los integrantes",
          state: "error",
          detail: `Incompletos: ${incomplete.map((m) => m.name).join(", ")}.`,
        }
      : { key: "data", label: "Datos de los integrantes", state: "ok", detail: "Completos." },
  );
  const unsigned = input.members.filter((member) => !member.signed && !member.scanned);
  items.push(
    unsigned.length
      ? { key: "signatures", label: "Firmas", state: "error", detail: `Falta: ${unsigned.map((m) => m.name).join(", ")}.` }
      : { key: "signatures", label: "Firmas", state: "ok", detail: input.members.length > 1 ? "Firmaron todos." : "Firmado." },
  );
  return items;
}

/** Cambios de los estudiantes que importan al revisar de nuevo (no firmas ni reenvíos). */
const STUDENT_CHANGES = new Set([
  "PROPOSAL_UPDATED",
  "DATA_UPDATED",
  "INVITED",
  "TEAMMATE_REMOVED",
  "ACCEPTED",
  "LEFT",
  "SCAN_UPLOADED",
  "SCAN_REMOVED",
]);
const STAFF_EVENTS = new Set(["APPROVED", "APPROVAL_REVERTED", "TRIBUNAL_ASSIGNED", "TRIBUNAL_REMOVED"]);

type EventLike = { type: string; detail: string | null; created_at: Date | string; actor_name?: string | null };

export type Resubmission = { returnedAt: string; observations: string | null; changes: string[] };

/**
 * Si el registro vuelve después de una devolución: qué se pidió y qué hicieron desde entonces.
 * `events` puede venir en cualquier orden.
 */
export function resubmission(events: EventLike[]): Resubmission | null {
  const time = (value: Date | string) => new Date(value).getTime();
  const ordered = [...events].sort((a, b) => time(a.created_at) - time(b.created_at));
  const returnedIndex = ordered.map((event) => event.type).lastIndexOf("RETURNED");
  if (returnedIndex === -1) return null;
  const after = ordered.slice(returnedIndex + 1);
  const lastSubmitted = after.map((event) => event.type).lastIndexOf("SUBMITTED");
  if (lastSubmitted === -1) return null;
  // Después de la devolución, secretaría ya volvió a decidir: el aviso ya no corresponde.
  if (after.some((event) => STAFF_EVENTS.has(event.type))) return null;
  const changes = [
    ...new Set(
      after
        .slice(0, lastSubmitted)
        .filter((event) => STUDENT_CHANGES.has(event.type))
        .map((event) => `${event.actor_name ? `${event.actor_name}: ` : ""}${(eventLabels[event.type] ?? event.type).toLowerCase()}`),
    ),
  ];
  const returned = ordered[returnedIndex];
  return { returnedAt: new Date(returned.created_at).toISOString(), observations: returned.detail, changes };
}

/** Días completos que lleva esperando revisión. */
export function waitingDays(submittedAt: Date | string | null, now: number): number | null {
  if (!submittedAt) return null;
  return Math.max(0, Math.floor((now - new Date(submittedAt).getTime()) / 86_400_000));
}

export const LONG_WAIT_DAYS = 5;

/** Observación para devolver un tema que repite el propósito de otro ya aprobado. */
export const SAME_PURPOSE_OBSERVATION =
  "Ya hay un tema aprobado con el mismo propósito para la misma institución: replantea el objetivo, el alcance o la institución beneficiaria.";

/** Observaciones que secretaría escribe seguido: se agregan al texto y se pueden editar. */
export const QUICK_OBSERVATIONS = [
  "El título debe ser una oración enunciativa, clara y sin abreviaturas.",
  "La propuesta no alcanza las 800 palabras sugeridas: amplía el problema, los objetivos y la justificación.",
  "Revisa la ortografía y la redacción de la propuesta.",
  "La modalidad elegida no corresponde con la propuesta: revísala.",
  "Sugiere un tutor/a del catálogo de docentes de tu carrera.",
  "Completa tus datos informativos antes de volver a enviar.",
];
