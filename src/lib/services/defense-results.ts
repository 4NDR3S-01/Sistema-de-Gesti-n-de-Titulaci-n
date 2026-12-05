import "server-only";
import { staffRoles } from "@/lib/auth-roles";
import type { CurrentUser } from "@/lib/current-user";
import { addEvent } from "@/lib/data/pat";
import {
  getGradingRules,
  getResult,
  membersOf,
  membersOfMany,
  pastDefenseRegistrations,
  resultsOf,
  resultsOfMany,
  saveGradingRules,
  saveResults,
  type ResultEntry,
  type ResultMember,
  type ResultRow,
} from "@/lib/data/defense-results";
import { getTribunalByRegistration, listTribunals, type TribunalRow } from "@/lib/data/tribunals";
import { getStudentByUserId } from "@/lib/data/students";
import {
  computeGrade,
  MAX_GRADE,
  OUTCOME_LABELS,
  standing,
  type DefenseOutcome,
  type GradingRules,
  type StudentStanding,
} from "@/lib/defense-grading";
import { notify } from "@/lib/notify";
import { ecuadorNow } from "@/lib/schedule-rules";
import { failure, invalid, success, type ServiceResult } from "@/lib/services/result";

const isStaff = (user: CurrentUser) => (staffRoles as readonly string[]).includes(user.role);
const FORBIDDEN = failure(403, "forbidden", "No tienes permiso para esta acción.");

/** La defensa ya empezó (la nota se registra desde la hora de inicio). */
export function defenseStarted(tribunal: Pick<TribunalRow, "defense_date" | "defense_time">, now = ecuadorNow()): boolean {
  return `${tribunal.defense_date} ${tribunal.defense_time.slice(0, 2)}` <= `${now.date} ${String(now.hour).padStart(2, "0")}`;
}

export type SheetMember = ResultMember & {
  results: ResultRow[];
  standing: StudentStanding;
  /** Resultado ya guardado para la fecha actual del tribunal (se puede corregir). */
  current: ResultRow | null;
  /** Qué defensa se registra ahora, o null si su caso está cerrado desde antes. */
  attempt: number | null;
};

function sheetMembers(rules: GradingRules, tribunal: TribunalRow, members: ResultMember[], results: ResultRow[]): SheetMember[] {
  return members.map((member) => {
    const own = results.filter((result) => result.student_id === member.student_id);
    const current = own.find((result) => result.defense_date === tribunal.defense_date) ?? null;
    // Para decidir qué defensa toca se miran solo las anteriores a esta fecha.
    const before = own.filter((result) => result.defense_date < tribunal.defense_date);
    const prior = standing(rules, before);
    const attempt = current ? current.attempt : prior.kind === "PENDING" || prior.kind === "RETRY" ? prior.attempt : null;
    return { ...member, results: own, standing: standing(rules, own), current, attempt };
  });
}

export type ResultsState = "TO_RECORD" | "NEEDS_DATE" | "DONE";

const stateOf = (members: SheetMember[]): ResultsState =>
  members.some((member) => member.attempt !== null && !member.current)
    ? "TO_RECORD"
    : members.some((member) => member.standing.kind === "RETRY")
      ? "NEEDS_DATE"
      : "DONE";

export type ResultsBoardItem = {
  registrationId: number;
  title: string;
  career: string;
  date: string;
  time: string;
  place: string;
  state: ResultsState;
  members: { studentId: number; name: string; standing: StudentStanding; last: ResultRow | null }[];
};

/** Defensas que ya llegaron, en tres grupos: por registrar, segunda defensa por programar y con resultado. */
export async function getResultsBoard(): Promise<ResultsBoardItem[]> {
  const now = ecuadorNow();
  const [rules, ids, tribunals] = await Promise.all([getGradingRules(), pastDefenseRegistrations(now.date), listTribunals()]);
  const [members, results] = await Promise.all([membersOfMany(ids), resultsOfMany(ids)]);
  const byId = new Map(tribunals.map((tribunal) => [tribunal.registration_id, tribunal]));
  return ids.flatMap((id) => {
    const tribunal = byId.get(id);
    if (!tribunal || !defenseStarted(tribunal, now)) return [];
    const sheet = sheetMembers(
      rules,
      tribunal,
      members.filter((member) => member.registration_id === id),
      results.filter((result) => result.registration_id === id),
    );
    return [
      {
        registrationId: id,
        title: tribunal.title,
        career: tribunal.career,
        date: tribunal.defense_date,
        time: tribunal.defense_time,
        place: tribunal.place,
        state: stateOf(sheet),
        members: sheet.map((member) => ({
          studentId: member.student_id,
          name: member.name,
          standing: member.standing,
          last: member.results.at(-1) ?? null,
        })),
      },
    ];
  });
}

/** Cuántas defensas esperan su nota (para el número de la pestaña). */
export async function countResultsToRecord(): Promise<number> {
  return (await getResultsBoard()).filter((item) => item.state === "TO_RECORD").length;
}

export type ResultSheet = {
  tribunal: TribunalRow;
  rules: GradingRules;
  started: boolean;
  state: ResultsState;
  members: SheetMember[];
};

export async function getResultSheet(registrationId: number): Promise<ResultSheet | null> {
  const tribunal = await getTribunalByRegistration(registrationId);
  if (!tribunal) return null;
  const [rules, members, results] = await Promise.all([getGradingRules(), membersOf(registrationId), resultsOf(registrationId)]);
  const sheet = sheetMembers(rules, tribunal, members, results);
  return { tribunal, rules, started: defenseStarted(tribunal), state: stateOf(sheet), members: sheet };
}

/** «8,5» o «8.5» → 8.5; null si está vacío; NaN si no es una nota válida. */
export function parseGrade(value: unknown): number | null {
  const text = String(value ?? "")
    .trim()
    .replace(",", ".");
  if (!text) return null;
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return Number.NaN;
  const grade = Number(text);
  return grade >= 0 && grade <= MAX_GRADE ? grade : Number.NaN;
}

const ATTENDANCE = ["PRESENT", "ABSENT", "WITHDRAWN", "SKIP"] as const;
const comma = (grade: number) => grade.toFixed(2).replace(".", ",");

/**
 * Registra (o corrige) el resultado de cada integrante de la defensa actual.
 * Campos: m<id>.attendance (PRESENT | ABSENT | WITHDRAWN), m<id>.written, m<id>.president,
 * m<id>.memberOne, m<id>.memberTwo y observations.
 */
export async function recordResults(
  user: CurrentUser,
  registrationId: number,
  input: Record<string, unknown>,
): Promise<ServiceResult<{ corrected: boolean }>> {
  if (!isStaff(user)) return FORBIDDEN;
  const sheet = await getResultSheet(registrationId);
  if (!sheet) return failure(404, "not_found", "Esa defensa no tiene una convocatoria publicada.");

  const observations =
    String(input.observations ?? "")
      .trim()
      .slice(0, 1000) || null;
  const errors: Record<string, string[]> = {};
  const entries: ResultEntry[] = [];
  for (const member of sheet.members) {
    if (member.attempt === null) continue;
    const key = `m${member.student_id}`;
    const attendance = String(input[`${key}.attendance`] ?? "PRESENT");
    if (!(ATTENDANCE as readonly string[]).includes(attendance)) {
      errors[`${key}.attendance`] = ["Elige si se presentó."];
      continue;
    }
    // Antes de la defensa solo se registra quién desistió; el resto queda para después.
    if (attendance === "SKIP" || (!sheet.started && attendance !== "WITHDRAWN")) continue;
    if (attendance !== "PRESENT") {
      entries.push({
        studentId: member.student_id,
        attempt: member.attempt,
        outcome: attendance as DefenseOutcome,
        written: null,
        orals: null,
        oral: null,
        final: null,
        observations,
      });
      continue;
    }
    const grades = (["written", "president", "memberOne", "memberTwo"] as const).map((field) => {
      const grade = parseGrade(input[`${key}.${field}`]);
      if (grade === null) errors[`${key}.${field}`] = ["Falta la nota."];
      else if (Number.isNaN(grade)) errors[`${key}.${field}`] = [`Escribe una nota de 0 a ${MAX_GRADE}, con hasta dos decimales.`];
      return grade ?? Number.NaN;
    });
    if (grades.some(Number.isNaN)) continue;
    const [written, president, memberOne, memberTwo] = grades;
    const computed = computeGrade(sheet.rules, written, [president, memberOne, memberTwo]);
    entries.push({
      studentId: member.student_id,
      attempt: member.attempt,
      outcome: computed.approved ? "APPROVED" : "FAILED",
      written,
      orals: [president, memberOne, memberTwo],
      oral: computed.oral,
      final: computed.final,
      observations,
    });
  }
  if (Object.keys(errors).length) return invalid(errors);
  if (!entries.length)
    return sheet.started
      ? failure(409, "closed", "Esta defensa ya no tiene integrantes por calificar.")
      : failure(409, "not_started", "La defensa todavía no empieza: por ahora solo puedes registrar quién desistió.");

  const { corrected } = await saveResults(registrationId, sheet.tribunal, entries, sheet.rules, user.id);
  const names = new Map(sheet.members.map((member) => [member.student_id, member.name]));
  const summary = entries
    .map(
      (entry) => `${names.get(entry.studentId)}: ${OUTCOME_LABELS[entry.outcome]}${entry.final !== null ? ` (${comma(entry.final)})` : ""}`,
    )
    .join(". ");
  await addEvent(registrationId, user.id, corrected ? "DEFENSE_RESULT_CORRECTED" : "DEFENSE_RESULT", summary);
  await notify.defenseResult(registrationId, entries, sheet.rules, corrected);
  return success({ corrected });
}

/** Cambia las reglas de la nota (solo administración). Las actas ya emitidas conservan las suyas. */
export async function updateGradingRules(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  if (user.role !== "ADMIN") return failure(403, "forbidden", "Solo administración cambia las reglas de la nota.");
  const weight = Number(input.writtenWeight);
  const pass = parseGrade(input.passGrade);
  const attempts = Number(input.maxAttempts);
  const errors: Record<string, string[]> = {};
  if (!Number.isInteger(weight) || weight < 0 || weight > 100) errors.writtenWeight = ["Escribe un porcentaje entero de 0 a 100."];
  if (pass === null || Number.isNaN(pass) || pass <= 0) errors.passGrade = [`Escribe una nota de 0,01 a ${MAX_GRADE}.`];
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 5) errors.maxAttempts = ["Escribe un número de 1 a 5."];
  if (Object.keys(errors).length) return invalid(errors);
  await saveGradingRules({ writtenWeight: weight, passGrade: pass as number, maxAttempts: attempts }, user.id);
  return success();
}

/** El acta la ven secretaría y administración, y el propio estudiante. */
export async function resultForActa(user: CurrentUser, resultId: number): Promise<ServiceResult<ResultRow>> {
  const result = Number.isInteger(resultId) && resultId > 0 ? await getResult(resultId) : null;
  if (!result || !result.acta_number) return failure(404, "not_found", "Acta no encontrada.");
  if (!isStaff(user)) {
    const student = await getStudentByUserId(user.id);
    if (!student || student.id !== result.student_id) return failure(404, "not_found", "Acta no encontrada.");
  }
  return success(result);
}

/** Si la defensa ya se calificó y nadie necesita otra, no se puede reprogramar. */
export async function closedForReschedule(registrationId: number): Promise<boolean> {
  const sheet = await getResultSheet(registrationId);
  if (!sheet || !sheet.members.some((member) => member.current)) return false;
  return sheet.members.every((member) => member.standing.kind !== "RETRY" && member.standing.kind !== "PENDING");
}
