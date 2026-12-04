import "server-only";
import { staffRoles } from "@/lib/auth-roles";
import type { CurrentUser } from "@/lib/current-user";
import { pgErrorCode } from "@/lib/db";
import { listTeachers } from "@/lib/data/teachers";
import {
  deleteTribunal,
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
import { ecuadorNow, firstFreeSlot, hourLabel, slotProblems, type Busy } from "@/lib/schedule-rules";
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

/** Clases y defensas (publicadas y borradores) para validar choques. */
export async function busyNow(): Promise<Busy> {
  const [classes, defenses] = await Promise.all([listClassBlocks(), listDefenseBlocks()]);
  return { classes, defenses };
}

/**
 * Los docentes se eligen del catálogo (se guardan con su nombre oficial) y la hora no puede chocar
 * con clases, otras defensas ni el lugar. Devuelve los errores por campo, o los datos listos.
 */
async function check(data: Parsed): Promise<{ fields: TribunalFields } | { errors: Record<string, string[]> }> {
  const catalog = await listTeachers({ onlyActive: true });
  const errors: Record<string, string[]> = {};
  const people: Record<string, string | null> = {};
  for (const field of PEOPLE) {
    if (!data[field]) {
      people[field] = null;
      continue;
    }
    const teacher = findTeacher(catalog, data[field]);
    if (!teacher) errors[field] = ["Elige un docente del catálogo."];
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
  const result = await check(parsed.data);
  if ("errors" in result) return invalid(result.errors);
  if (!(await saveTribunalDraft(parsed.data.registrationId, result.fields, user.id))) {
    return invalid({ registrationId: ["El tema de este estudiante no está aprobado."] });
  }
  return success();
}

/** Publica la convocatoria: exige todo completo y avisa al estudiante (correo con .ics y notificación). */
export async function publish(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = tribunalSchema.safeParse(normalize(input));
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const state = await getTribunalState(parsed.data.registrationId);
  if (state?.status === "PUBLISHED") return invalid({ registrationId: ["Este estudiante ya tiene una convocatoria publicada."] });
  const result = await check(parsed.data);
  if ("errors" in result) return invalid(result.errors);
  try {
    if (!(await publishTribunal(parsed.data.registrationId, result.fields, user.id))) {
      return invalid({ registrationId: ["El tema de este estudiante no está aprobado."] });
    }
  } catch (error) {
    if (pgErrorCode(error) === "23505") return invalid({ registrationId: ["Este estudiante ya tiene un tribunal asignado."] });
    throw error;
  }
  await notify.tribunalAssigned(parsed.data.registrationId);
  return success();
}

/** Cambia fecha, hora, lugar o docentes de una convocatoria publicada y avisa al estudiante. */
export async function reschedule(user: CurrentUser, registrationId: number, input: Record<string, unknown>): Promise<ServiceResult> {
  if (!isStaff(user)) return FORBIDDEN;
  const parsed = tribunalRescheduleSchema.safeParse({ ...normalize(input), registrationId });
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  const result = await check(parsed.data);
  if ("errors" in result) return invalid(result.errors);
  if (!(await rescheduleTribunal(registrationId, result.fields, user.id))) {
    return failure(404, "not_found", "No hay una convocatoria publicada para reprogramar.");
  }
  await notify.tribunalRescheduled(registrationId);
  return success();
}

/** Anula una convocatoria publicada (avisa al estudiante) o descarta un borrador (sin aviso). */
export async function removeTribunal(user: CurrentUser, id: number): Promise<ServiceResult<{ wasPublished: boolean }>> {
  if (!isStaff(user)) return FORBIDDEN;
  const removed = await deleteTribunal(id, user.id);
  if (removed?.wasPublished) await notify.tribunalRemoved(removed.registrationId);
  return success({ wasPublished: Boolean(removed?.wasPublished) });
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
  const [candidates, classes, defenses, teachers] = await Promise.all([
    listApprovedWithoutTribunal(),
    listClassBlocks(),
    listDefenseBlocks(),
    listTeachers({ onlyActive: true }),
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
    teachers: teachers.map((teacher) => ({ name: teacher.name, title: teacher.title })),
    places,
    now: ecuadorNow(),
  };
}
