/**
 * Reglas de horario de las defensas, sin base de datos (las usan el servidor, la web y las pruebas):
 * una defensa dura 1 hora, de lunes a viernes, empieza en punto entre 07:00 y 19:00 y no puede
 * chocar con clases ni otras defensas (publicadas o en borrador) de sus docentes, ni con el lugar.
 */
import { teacherKey } from "@/lib/teacher-rules";

export const FIRST_HOUR = 7;
export const LAST_HOUR = 19;
export const DEFENSE_HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);

export type ClassBlock = { teacher: string; weekday: number; start: string; end: string; subject: string };

export type DefenseBlock = {
  id: number;
  registrationId: number;
  date: string | null;
  time: string | null;
  place: string | null;
  /** Tutor/a, presidente/a y evaluadores (los que falten en un borrador van como null). */
  people: (string | null)[];
  status: "DRAFT" | "PUBLISHED";
  student: string;
};

export type Busy = { classes: ClassBlock[]; defenses: DefenseBlock[] };

/** Para quién se busca el horario. */
export type Wanted = { people: (string | null | undefined)[]; place?: string | null; excludeRegistrationId?: number };

/** Fecha (AAAA-MM-DD) y hora actuales en Ecuador. */
export type Now = { date: string; hour: number };

export function ecuadorNow(at = new Date()): Now {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

const utc = (date: string) => new Date(`${date}T12:00:00Z`);

/** 1 = lunes … 7 = domingo. */
export function weekday(date: string): number {
  const day = utc(date).getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDays(date: string, days: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const mondayOf = (date: string) => addDays(date, 1 - weekday(date));

/** Lunes a viernes de la semana que empieza en `monday`. */
export const weekDates = (monday: string) => [0, 1, 2, 3, 4].map((i) => addDays(monday, i));

export const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
};

const placeKey = (place: string) => place.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const named = (people: Wanted["people"]) => [...new Set(people.filter((name): name is string => Boolean(name?.trim())))];

/** Por qué no se puede usar esa hora (vacío si está libre para todos). */
export function slotProblems(date: string, hour: number, wanted: Wanted, busy: Busy, now: Now): string[] {
  const problems: string[] = [];
  if (weekday(date) > 5) problems.push("Las defensas son de lunes a viernes.");
  if (!Number.isInteger(hour) || hour < FIRST_HOUR || hour > LAST_HOUR) {
    problems.push(`La defensa empieza en punto, entre las ${hourLabel(FIRST_HOUR)} y las ${hourLabel(LAST_HOUR)}.`);
  }
  if (date < now.date || (date === now.date && hour <= now.hour)) problems.push("Esa hora ya pasó.");
  if (problems.length) return problems;

  const start = hour * 60;
  const end = start + 60;
  const day = weekday(date);
  const people = named(wanted.people);
  const keys = new Map(people.map((name) => [teacherKey(name), name]));

  for (const block of busy.classes) {
    const who = keys.get(teacherKey(block.teacher));
    if (who && block.weekday === day && minutes(block.start) < end && minutes(block.end) > start) {
      problems.push(`${who} tiene clase de ${block.subject} de ${block.start.slice(0, 5)} a ${block.end.slice(0, 5)}.`);
    }
  }
  for (const defense of busy.defenses) {
    if (!defense.date || !defense.time || defense.date !== date) continue;
    if (wanted.excludeRegistrationId && defense.registrationId === wanted.excludeRegistrationId) continue;
    const from = minutes(defense.time);
    if (!(from < end && from + 60 > start)) continue;
    const label = defense.status === "DRAFT" ? `${defense.student}, en borrador` : defense.student;
    for (const person of named(defense.people)) {
      const who = keys.get(teacherKey(person));
      if (who) problems.push(`${who} tiene otra defensa a esa hora (${label}).`);
    }
    if (wanted.place?.trim() && defense.place && placeKey(defense.place) === placeKey(wanted.place)) {
      problems.push(`El lugar «${defense.place}» ya tiene otra defensa a esa hora (${label}).`);
    }
  }
  return problems;
}

export type MatrixCell = { date: string; hour: number; problems: string[] };

/** Semana de lunes a viernes × horas de inicio posibles. */
export function weekMatrix(monday: string, wanted: Wanted, busy: Busy, now: Now): MatrixCell[][] {
  return DEFENSE_HOURS.map((hour) =>
    weekDates(monday).map((date) => ({ date, hour, problems: slotProblems(date, hour, wanted, busy, now) })),
  );
}

/** Primera hora libre para todos desde `from` (incluido), buscando hasta `days` días. */
export function firstFreeSlot(from: string, wanted: Wanted, busy: Busy, now: Now, days = 90): { date: string; hour: number } | null {
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    if (weekday(date) > 5) continue;
    for (const hour of DEFENSE_HOURS) {
      if (slotProblems(date, hour, wanted, busy, now).length === 0) return { date, hour };
    }
  }
  return null;
}

export type TeacherCell = { date: string; hour: number; kind: "class" | "defense" | "draft" | "free" | "past"; label?: string };

/** Semana de un docente: clases, defensas, borradores y horas libres. */
export function teacherWeek(monday: string, teacher: string, busy: Busy, now: Now): TeacherCell[][] {
  const key = teacherKey(teacher);
  return DEFENSE_HOURS.map((hour) =>
    weekDates(monday).map((date): TeacherCell => {
      const start = hour * 60;
      const lesson = busy.classes.find(
        (block) =>
          teacherKey(block.teacher) === key &&
          block.weekday === weekday(date) &&
          minutes(block.start) < start + 60 &&
          minutes(block.end) > start,
      );
      if (lesson) return { date, hour, kind: "class", label: lesson.subject };
      const defense = busy.defenses.find(
        (item) =>
          item.date === date &&
          item.time &&
          Math.abs(minutes(item.time) - start) < 60 &&
          item.people.some((person) => person && teacherKey(person) === key),
      );
      if (defense) return { date, hour, kind: defense.status === "DRAFT" ? "draft" : "defense", label: defense.student };
      if (date < now.date || (date === now.date && hour <= now.hour)) return { date, hour, kind: "past" };
      return { date, hour, kind: "free" };
    }),
  );
}

/** Cuántos tribunales (publicados y en borrador) integra el docente. */
export function workload(teacher: string, defenses: DefenseBlock[]): { published: number; drafts: number } {
  const key = teacherKey(teacher);
  const mine = defenses.filter((item) => item.people.some((person) => person && teacherKey(person) === key));
  return {
    published: mine.filter((item) => item.status === "PUBLISHED").length,
    drafts: mine.filter((item) => item.status === "DRAFT").length,
  };
}
