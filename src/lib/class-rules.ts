/** Reglas del horario de clases de un docente (compartidas por la ventana y el servidor). */

export const CLASS_FIRST = "07:00";
export const CLASS_LAST = "21:00";
/** Una clase dura como máximo 6 horas seguidas. */
export const CLASS_MAX_MINUTES = 6 * 60;
export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;

export type ClassBlock = { id?: number; weekday: number; start: string; end: string; subject: string };

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const fromMinutes = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Horas posibles de inicio y fin, cada media hora entre 07:00 y 21:00. */
export const HALF_HOURS = Array.from({ length: (toMinutes(CLASS_LAST) - toMinutes(CLASS_FIRST)) / 30 + 1 }, (_, i) =>
  fromMinutes(toMinutes(CLASS_FIRST) + i * 30),
);

/** Problemas del bloque en sí (día, horas, materia), con mensajes para el formulario. */
export function classIssues(block: ClassBlock): Partial<Record<"weekday" | "start" | "end" | "subject", string>> {
  const issues: Partial<Record<"weekday" | "start" | "end" | "subject", string>> = {};
  if (!Number.isInteger(block.weekday) || block.weekday < 1 || block.weekday > 5) issues.weekday = "Elige un día de lunes a viernes.";
  const valid = (time: string) => /^\d{2}:(00|30)$/.test(time) && time >= CLASS_FIRST && time <= CLASS_LAST;
  if (!valid(block.start) || block.start === CLASS_LAST) issues.start = "Elige una hora de inicio entre 07:00 y 20:30.";
  if (!valid(block.end)) issues.end = "Elige una hora de fin entre 07:30 y 21:00.";
  else if (!issues.start && toMinutes(block.end) <= toMinutes(block.start)) issues.end = "La clase debe terminar después de empezar.";
  else if (!issues.start && toMinutes(block.end) - toMinutes(block.start) > CLASS_MAX_MINUTES)
    issues.end = "Una clase dura como máximo 6 horas.";
  const subject = block.subject.trim();
  if (subject.length < 3) issues.subject = "Escribe la materia (p. ej. Bases de Datos).";
  else if (subject.length > 120) issues.subject = "La materia no puede superar 120 caracteres.";
  return issues;
}

/** La clase del mismo docente con la que se cruza, o null. Al editar se ignora la propia. */
export function overlappingClass(classes: ClassBlock[], block: ClassBlock): ClassBlock | null {
  return (
    classes.find(
      (other) =>
        other.id !== block.id &&
        other.weekday === block.weekday &&
        toMinutes(other.start) < toMinutes(block.end) &&
        toMinutes(other.end) > toMinutes(block.start),
    ) ?? null
  );
}

/** Mensaje claro para un cruce. */
export const overlapMessage = (other: ClassBlock) =>
  `Se cruza con ${other.subject} (${WEEKDAYS[other.weekday - 1].toLowerCase()} de ${other.start.slice(0, 5)} a ${other.end.slice(0, 5)}).`;
