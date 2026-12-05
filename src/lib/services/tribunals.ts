import "server-only";
import { staffRoles } from "@/lib/auth-roles";
import type { CurrentUser } from "@/lib/current-user";
import { pgErrorCode, withTransaction } from "@/lib/db";
import { listAbsences, listClosedDays, listTeachers } from "@/lib/data/teachers";
import {
  deleteTribunal,
  getTribunalByRegistration,
  listApprovedWithoutTribunal,
  registrationOfTribunal,
  getTribunalState,
  listClassBlocks,
  listDefenseBlocks,
  publishTribunal,
  rescheduleTribunal,
  saveTribunalDraft,
  type TribunalFields,
} from "@/lib/data/tribunals";
import { notify } from "@/lib/notify";
import { closedForReschedule } from "@/lib/services/defense-results";
import { ecuadorNow, firstFreeSlot, hourLabel, isShortNotice, SHORT_NOTICE_HOURS, slotProblems, type Busy } from "@/lib/schedule-rules";
import { failure, invalid, success, type ServiceResult } from "@/lib/services/result";
import { findTeacher } from "@/lib/teacher-rules";
import type { Board } from "@/lib/tribunal-board";
import { tribunalDraftSchema, tribunalRescheduleSchema, tribunalSchema } from "@/lib/validation";

const isStaff = (user: CurrentUser) => (staffRoles as readonly string[]).includes(user.role);
const FORBIDDEN = failure(403, "forbidden", "No tienes permiso para esta acción.");
const PEOPLE = ["tutor", "president", "memberOne", "memberTwo"] as const;

type Parsed = Partial<Record<(typeof PEOPLE)[number] | "defenseDate" | "defenseTime" | "place", string>> & { registrationId: number };

/** La app envía booleanos; los esquemas esperan "on" como un checkbox HTML. */
const normalize = (input: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value === true ? "on" : value === false ? undefined : value]));

/** Clases, defensas (publicadas y borradores), permisos y días sin actividad para validar choques. */
export async function busyNow(): Promise<Busy> {
  const [classes, defenses, absences, closed] = await Promise.all([
    listClassBlocks(),
    listDefenseBlocks(),
    listAbsences(),
    listClosedDays(),
  ]);
  return { classes, defenses, absences, closed };
}

/**
 * Dos personas guardando a la vez la misma hora: se revisa y se guarda de a una. El candado vive
 * en una transacción aparte y se suelta cuando lo guardado ya es visible para la siguiente.
 */
const withScheduleLock = <T>(work: () => Promise<T>): Promise<T> =>
  withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(720101)");
    return work();
  });

const confirmed = (value: unknown) => value === true || value === "on" || value === "1" || value === "true";

/** Con menos de 48 horas de anticipación se pide confirmar que se avisará a todos. */
function shortNoticeError(fields: TribunalFields, input: Record<string, unknown>): Record<string, string[]> | null {
  if (!fields.defenseDate || !fields.defenseTime || confirmed(input.confirmShortNotice)) return null;
  if (!isShortNotice(fields.defenseDate, Number(fields.defenseTime.slice(0, 2)), ecuadorNow())) return null;
  return {
    confirmShortNotice: [`Faltan menos de ${SHORT_NOTICE_HOURS} horas para la defensa: confirma que avisarás también por teléfono.`],
  };
}

/**
 * Los docentes se eligen del catálogo (se guardan con su nombre oficial) y la hora no puede chocar
 * con clases, otras defensas ni el lugar. Devuelve los errores por campo, o los datos listos.
 */
async function check(data: Parsed): Promise<{ fields: TribunalFields } | { errors: Record<string, string[]> }> {
  const all = await listTeachers();
  const catalog = all.filter((teacher) => teacher.is_active);
  const errors: Record<string, string[]> = {};
  const people: Record<string, string | null> = {};
  for (const field of PEOPLE) {
    if (!data[field]) {
      people[field] = null;
      continue;
    }
    const teacher = findTeacher(catalog, data[field]);
    const inactive = !teacher && findTeacher(all, data[field]);
    if (inactive) errors[field] = [`${inactive.name} está inactivo: elige a otro docente.`];
    else if (!teacher) errors[field] = ["Elige un docente del catálogo."];
    people[field] = teacher?.name ?? null;
  }
  if (Object.keys(errors).length) return { errors };

  const fields: TribunalFields = {
    defenseDate: data.defenseDate ?? null,
    defenseTime: data.defenseTime ?? null,
    place: data.place ?? null,
    tutor: people.tutor,
    president: people.president,
    memberOne: people.memberOne,
    memberTwo: people.memberTwo,
  };
  if (fields.defenseDate && fields.defenseTime) {
    const problems = slotProblems(
      fields.defenseDate,
      Number(fields.defenseTime.slice(0, 2)),
      {
        people: [fields.tutor, fields.president, fields.memberOne, fields.memberTwo],
        place: fields.place,
        excludeRegistrationId: data.registrationId,
      },
      await busyNow(),
      ecuadorNow(),
    );
    if (problems.length) return { errors: { defenseTime: problems } };
  }
  return { fields };
}

/** Guarda lo que haya del tribunal como borrador: aparta el horario, el estudiante no lo ve. */
export async function saveDraft(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = tribunalDraftSchema.safeParse(normalize(input));
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const state = await getTribunalState(parsed.data.registrationId);
  if (state?.status === "PUBLISHED") return failure(409, "published", "Esta convocatoria ya está publicada: usa «Reprogramar».");
  return withScheduleLock(async () => {
    const result = await check(parsed.data);
    if ("errors" in result) return invalid(result.errors);
    if (!(await saveTribunalDraft(parsed.data.registrationId, result.fields, user.id))) {
      return invalid({ registrationId: ["El tema de este estudiante no está aprobado."] });
    }
    return success();
  });
}

/** Publica la convocatoria: exige todo completo y avisa al estudiante (correo con .ics y notificación). */
export async function publish(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = tribunalSchema.safeParse(normalize(input));
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const state = await getTribunalState(parsed.data.registrationId);
  if (state?.status === "PUBLISHED") return invalid({ registrationId: ["Este estudiante ya tiene una convocatoria publicada."] });
  const outcome = await withScheduleLock(async (): Promise<ServiceResult | null> => {
    const result = await check(parsed.data);
    if ("errors" in result) return invalid(result.errors);
    const notice = shortNoticeError(result.fields, input);
    if (notice) return invalid(notice);
    try {
      if (!(await publishTribunal(parsed.data.registrationId, result.fields, user.id))) {
        return invalid({ registrationId: ["El tema de este estudiante no está aprobado."] });
      }
    } catch (error) {
      if (pgErrorCode(error) === "23505") return invalid({ registrationId: ["Este estudiante ya tiene un tribunal asignado."] });
      throw error;
    }
    return null;
  });
  if (outcome) return outcome;
  await notify.tribunalAssigned(parsed.data.registrationId);
  return success();
}

/** Cambia fecha, hora, lugar o docentes de una convocatoria publicada y avisa al estudiante. */
export async function reschedule(user: CurrentUser, registrationId: number, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  // Una defensa ya calificada en la que nadie necesita otra queda cerrada (sí se reprograma la de recuperación).
  if (await closedForReschedule(registrationId)) {
    return failure(409, "closed", "Esta defensa ya tiene resultado y nadie necesita otra. Si hay un error en la nota, corrígela en Resultados.");
  }
  const parsed = tribunalRescheduleSchema.safeParse({ ...normalize(input), registrationId });
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const before = await getTribunalByRegistration(registrationId);
  const outcome = await withScheduleLock(async (): Promise<ServiceResult | null> => {
    const result = await check(parsed.data);
    if ("errors" in result) return invalid(result.errors);
    const notice = shortNoticeError(result.fields, input);
    if (notice) return invalid(notice);
    if (!(await rescheduleTribunal(registrationId, result.fields, user.id))) {
      return failure(404, "not_found", "No hay una convocatoria publicada para reprogramar.");
    }
    return null;
  });
  if (outcome) return outcome;
  await notify.tribunalRescheduled(registrationId, before);
  return success();
}

/** Anula una convocatoria publicada (avisa al estudiante) o descarta un borrador (sin aviso). */
export async function removeTribunal(user: CurrentUser, id: number): Promise<ServiceResult<{ wasPublished: boolean }>> {
  if (!isStaff(user)) return FORBIDDEN;
  const registrationId = await registrationOfTribunal(id);
  if (!registrationId) return failure(404, "gone", "Esa convocatoria ya no existe: otra persona la anuló o la descartó.");
  const before = await getTribunalByRegistration(registrationId);
  // Una defensa que ya pasó queda en el historial: si no se realizó, se reprograma.
  if (
    before &&
    `${before.defense_date} ${before.defense_time.slice(0, 2)}` <= `${ecuadorNow().date} ${String(ecuadorNow().hour).padStart(2, "0")}`
  ) {
    return failure(409, "past", "Esa defensa ya pasó y queda en el historial. Si no se realizó, usa «Reprogramar».");
  }
  const removed = await deleteTribunal(id, user.id);
  if (!removed) return failure(404, "gone", "Esa convocatoria ya no existe: otra persona la anuló o la descartó.");
  if (removed.wasPublished) await notify.tribunalRemoved(removed.registrationId, before);
  return success({ wasPublished: removed.wasPublished });
}

/** Reprogramar por el id del tribunal (la app). */
export async function rescheduleById(user: CurrentUser, id: number, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const registrationId = await registrationOfTribunal(id);
  if (!registrationId) return failure(404, "not_found", "Convocatoria no encontrada.");
  return reschedule(user, registrationId, input);
}

/** Primera hora libre para los docentes y el lugar elegidos (desde mañana o la fecha indicada). */
export async function firstFree(
  user: CurrentUser,
  params: { people: string[]; place?: string | null; registrationId?: number; from?: string | null },
): Promise<ServiceResult<{ date: string; time: string } | null>> {
  if (!isStaff(user)) return FORBIDDEN;
  const now = ecuadorNow();
  const from = params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from) && params.from > now.date ? params.from : now.date;
  const slot = firstFreeSlot(
    from,
    { people: params.people, place: params.place, excludeRegistrationId: params.registrationId },
    await busyNow(),
    now,
  );
  return success(slot ? { date: slot.date, time: hourLabel(slot.hour) } : null);
}

/** Todo lo que necesitan las pantallas de Tribunales de la web. */
export async function getTribunalBoard(): Promise<Board> {
  const [candidates, classes, defenses, teachers, closed, absences] = await Promise.all([
    listApprovedWithoutTribunal(),
    listClassBlocks(),
    listDefenseBlocks(),
    listTeachers({ onlyActive: true }),
    listClosedDays(),
    listAbsences(),
  ]);
  const places = [...new Set(defenses.map((defense) => defense.place).filter((place): place is string => Boolean(place)))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
  return {
    candidates: candidates.map((row) => ({
      registrationId: row.registration_id,
      student: row.student_name ?? "",
      career: row.career,
      title: row.title,
      requestedTutor: row.requested_tutor,
      approvedAt: row.approved_at,
      draftId: row.draft_id,
      draft: {
        defenseDate: row.defense_date ?? "",
        defenseTime: row.defense_time ?? "",
        place: row.place ?? "",
        tutor: row.tutor ?? "",
        president: row.president ?? "",
        memberOne: row.member_one ?? "",
        memberTwo: row.member_two ?? "",
      },
    })),
    defenses,
    classes,
    closed,
    absences: absences.map(({ teacher, from, to, reason }) => ({ teacher, from, to, reason })),
    teachers: teachers.map((teacher) => ({ name: teacher.name, title: teacher.title })),
    places,
    now: ecuadorNow(),
  };
}
