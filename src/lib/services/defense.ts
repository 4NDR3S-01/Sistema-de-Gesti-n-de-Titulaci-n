import "server-only";
import type { CurrentUser } from "@/lib/current-user";
import { getPatDetailForStudent } from "@/lib/data/pat";
import { getStudentByUserId } from "@/lib/data/students";
import { listTeachers } from "@/lib/data/teachers";
import { calendarTokenForUser, getTribunalByStudent } from "@/lib/data/tribunals";
import { calendarLinks, defenseChange, mapsLink, type DefenseChange } from "@/lib/defense";
import { DEFENSE_MINUTES, fromTribunalRow } from "@/lib/ics";
import { appUrl } from "@/lib/mail";
import { findTeacher } from "@/lib/teacher-rules";
import { getGradingRules, resultsOfStudent } from "@/lib/data/defense-results";
import { attemptLabel, OUTCOME_LABELS, standing, type DefenseOutcome, type StudentStanding } from "@/lib/defense-grading";

/**
 * En qué punto está la defensa del estudiante:
 * sin perfil o sin registro; tema en trámite; aprobado esperando tribunal; programada; realizada.
 */
export type DefenseStage = "NO_PROFILE" | "NO_REGISTRATION" | "IN_PROGRESS" | "WAITING_TRIBUNAL" | "SCHEDULED" | "DONE";

export type DefenseResultView = {
  id: number;
  attempt: number;
  attemptLabel: string;
  date: string;
  outcome: DefenseOutcome;
  outcomeLabel: string;
  written: number | null;
  oral: number | null;
  final: number | null;
  writtenWeight: number;
  actaNumber: string | null;
  actaUrl: string | null;
};

export type DefensePerson = { role: string; duty: string; name: string; title: string | null };

export type StudentDefense = {
  stage: DefenseStage;
  registration: {
    id: number;
    title: string;
    status: string;
    option: string;
    modality: string | null;
    career: string;
    partner: string | null;
  } | null;
  defense: {
    date: string;
    time: string;
    endTime: string;
    /** Inicio en ISO con zona de Ecuador (para la cuenta regresiva). */
    startsAt: string;
    place: string;
    people: DefensePerson[];
    change: DefenseChange | null;
    links: { download: string; subscribe: string | null; google: string; outlook: string; maps: string };
  } | null;
  /** Resultados de sus defensas (la primera y las de recuperación), del más antiguo al más reciente. */
  results: DefenseResultView[];
  /** Cómo quedó su caso según esos resultados (null si aún no tiene nota). */
  standing: { kind: StudentStanding["kind"]; passGrade: number; maxAttempts: number } | null;
  /** Pasos del trámite con su fecha (null si aún no ocurre). */
  journey: { key: string; label: string; at: string | null; /** Ya ocurrió. */ past: boolean }[];
};

const plusMinutes = (time: string, minutes: number) => {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const toIso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : null);

export async function getStudentDefense(user: CurrentUser): Promise<StudentDefense> {
  const empty = { registration: null, defense: null, journey: [], results: [], standing: null };
  const student = await getStudentByUserId(user.id);
  if (!student) return { stage: "NO_PROFILE", ...empty };
  const detail = await getPatDetailForStudent(student.id);
  if (!detail || detail.membership.status !== "ACCEPTED") return { stage: "NO_REGISTRATION", ...empty };

  const { registration: r, members, events } = detail;
  const partner = members.find((m) => m.student_id !== student.id && m.status === "ACCEPTED");
  // Los eventos llegan del más reciente al más antiguo: se ordenan cronológicamente.
  const timeline = [...events].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime() || a.id - b.id);
  const firstOf = (type: string) => toIso(timeline.find((event) => event.type === type)?.created_at);
  const lastOf = (type: string) => toIso(timeline.filter((event) => event.type === type).at(-1)?.created_at);

  const registration = {
    id: r.id,
    title: r.title,
    status: r.status,
    option: r.approval_option,
    modality: r.modality ?? r.legacy_modality,
    career: r.career,
    partner: partner ? `${partner.name} ${partner.lastname}` : null,
  };

  const [tribunal, teachers, token, rows, rules] = await Promise.all([
    r.status === "APPROVED" ? getTribunalByStudent(student.id) : null,
    listTeachers({ onlyActive: false }),
    calendarTokenForUser(user.id),
    resultsOfStudent(student.id),
    getGradingRules(),
  ]);
  const own = rows.filter((row) => row.registration_id === r.id);
  const results: DefenseResultView[] = own.map((row) => ({
    id: row.id,
    attempt: row.attempt,
    attemptLabel: attemptLabel(row.attempt),
    date: row.defense_date,
    outcome: row.outcome,
    outcomeLabel: OUTCOME_LABELS[row.outcome],
    written: row.written_grade,
    oral: row.oral_grade,
    final: row.final_grade,
    writtenWeight: row.written_weight,
    actaNumber: row.acta_number,
    actaUrl: row.acta_number ? `/api/actas/${row.id}` : null,
  }));
  const standingNow = own.length
    ? { kind: standing(rules, own).kind, passGrade: rules.passGrade, maxAttempts: rules.maxAttempts }
    : null;

  const steps = [
    { key: "created", label: "Registro creado", at: toIso(r.created_at) },
    { key: "submitted", label: "Enviado a revisión", at: firstOf("SUBMITTED") ?? toIso(r.submitted_at) },
    { key: "approved", label: "Tema aprobado", at: lastOf("APPROVED") ?? (r.status === "APPROVED" ? toIso(r.reviewed_at) : null) },
    { key: "tribunal", label: "Tribunal asignado", at: tribunal ? lastOf("TRIBUNAL_ASSIGNED") : null },
    { key: "defense", label: "Defensa", at: tribunal ? `${tribunal.defense_date}T${tribunal.defense_time}:00-05:00` : null },
    { key: "result", label: "Resultado y acta", at: toIso(own.at(-1)?.recorded_at) },
  ];
  const nowMs = Date.now();
  const journey = steps.map((step) => ({ ...step, past: step.at !== null && Date.parse(step.at) <= nowMs }));

  if (!tribunal) {
    return {
      stage: r.status === "APPROVED" ? "WAITING_TRIBUNAL" : "IN_PROGRESS",
      registration,
      defense: null,
      journey,
      results,
      standing: standingNow,
    };
  }

  const like = fromTribunalRow(tribunal);
  const title = (name: string) => findTeacher(teachers, name)?.title ?? null;
  const people: DefensePerson[] = [
    { role: "Presidente/a", duty: "Dirige la defensa y la calificación", name: tribunal.president, title: title(tribunal.president) },
    { role: "Docente evaluador/a", duty: "Evalúa tu trabajo", name: tribunal.member_one, title: title(tribunal.member_one) },
    { role: "Docente evaluador/a", duty: "Evalúa tu trabajo", name: tribunal.member_two, title: title(tribunal.member_two) },
    { role: "Tutor/a", duty: "Asiste como observador/a", name: tribunal.tutor, title: title(tribunal.tutor) },
  ];
  const startsAt = `${tribunal.defense_date}T${tribunal.defense_time}:00-05:00`;
  const end = new Date(Date.parse(startsAt) + DEFENSE_MINUTES * 60_000);
  const links = calendarLinks(like);

  return {
    stage: end.getTime() < Date.now() ? "DONE" : "SCHEDULED",
    registration,
    defense: {
      date: tribunal.defense_date,
      time: tribunal.defense_time,
      endTime: plusMinutes(tribunal.defense_time, DEFENSE_MINUTES),
      startsAt,
      place: tribunal.place,
      people,
      change: defenseChange(timeline.map((event) => ({ type: event.type, detail: event.detail, created_at: toIso(event.created_at)! }))),
      links: {
        download: `/api/pat/${r.id}/defensa`,
        subscribe: token ? `${appUrl()}/api/calendario/${token}.ics` : null,
        google: links.google,
        outlook: links.outlook,
        maps: mapsLink(tribunal.place),
      },
    },
    journey,
    results,
    standing: standingNow,
  };
}
