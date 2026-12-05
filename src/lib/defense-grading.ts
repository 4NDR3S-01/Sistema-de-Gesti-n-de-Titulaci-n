/**
 * Reglas de la nota de titulación (sin base de datos, para probarlas solas).
 * Nota final = trabajo escrito × peso + promedio de la defensa oral × (1 − peso).
 */

export type GradingRules = {
  /** Porcentaje del trabajo escrito (el resto es la defensa oral). */
  writtenWeight: number;
  /** Nota mínima para aprobar. */
  passGrade: number;
  /** Cuántas defensas puede tener cada estudiante (la primera y las de recuperación). */
  maxAttempts: number;
};

export const DEFAULT_GRADING: GradingRules = { writtenWeight: 60, passGrade: 7, maxAttempts: 2 };
export const MAX_GRADE = 10;

export type DefenseOutcome = "APPROVED" | "FAILED" | "ABSENT" | "WITHDRAWN";

export const OUTCOME_LABELS: Record<DefenseOutcome, string> = {
  APPROVED: "Aprobado",
  FAILED: "Reprobado",
  ABSENT: "No se presentó",
  WITHDRAWN: "Desistió",
};

export const outcomeTone = (outcome: DefenseOutcome) =>
  outcome === "APPROVED" ? "success" : outcome === "WITHDRAWN" ? "neutral" : "danger";

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Promedio de la defensa oral, nota final y si aprueba. */
export function computeGrade(rules: GradingRules, written: number, orals: number[]) {
  const oral = round2(orals.reduce((sum, grade) => sum + grade, 0) / orals.length);
  const final = round2((written * rules.writtenWeight + oral * (100 - rules.writtenWeight)) / 100);
  return { oral, final, approved: final >= rules.passGrade };
}

/** Situación de un estudiante según sus resultados (de la primera defensa a la última). */
export type StudentStanding =
  | { kind: "PENDING"; attempt: number }
  | { kind: "RETRY"; attempt: number; used: number }
  | { kind: "APPROVED"; final: number }
  | { kind: "FAILED_FINAL"; used: number }
  | { kind: "WITHDRAWN" };

export function standing(rules: GradingRules, results: { outcome: DefenseOutcome; final_grade: number | null }[]): StudentStanding {
  const last = results.at(-1);
  if (!last) return { kind: "PENDING", attempt: 1 };
  if (last.outcome === "APPROVED") return { kind: "APPROVED", final: last.final_grade ?? 0 };
  if (last.outcome === "WITHDRAWN") return { kind: "WITHDRAWN" };
  // Reprobar o no presentarse cuentan como una defensa usada.
  const used = results.filter((result) => result.outcome === "FAILED" || result.outcome === "ABSENT").length;
  return used >= rules.maxAttempts ? { kind: "FAILED_FINAL", used } : { kind: "RETRY", attempt: used + 1, used };
}

export const ATTEMPT_LABELS = ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta"];
export const attemptLabel = (attempt: number) => `${ATTEMPT_LABELS[attempt - 1] ?? `${attempt}.ª`} defensa`;

const UNITS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"];
const TEENS = ["diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve"];
const TWENTIES = [
  "veinte",
  "veintiuno",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
];
const TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];

function under100(n: number): string {
  if (n <= 9) return UNITS[n];
  if (n < 20) return TEENS[n - 10];
  if (n < 30) return TWENTIES[n - 20];
  const unit = n % 10;
  return unit ? `${TENS[Math.floor(n / 10)]} y ${UNITS[unit]}` : TENS[n / 10];
}

/** 8.75 → «ocho con setenta y cinco centésimas»; 9 → «nueve». Para el acta. */
export function gradeInWords(grade: number): string {
  const cents = Math.round(grade * 100);
  const whole = Math.floor(cents / 100);
  const decimals = cents % 100;
  const head = UNITS[whole] ?? String(whole);
  if (!decimals) return head;
  // «centésima» es femenino: «una», «veintiuna», «treinta y una».
  return `${head} con ${under100(decimals).replace(/uno$/, "una")} ${decimals === 1 ? "centésima" : "centésimas"}`;
}

/** Número de acta legible: ACTA-2026-0007. */
export const actaNumber = (year: number, sequence: number) => `ACTA-${year}-${String(sequence).padStart(4, "0")}`;
