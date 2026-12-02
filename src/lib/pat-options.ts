/** Opciones del formato institucional PAT-04-F-002 (compartidas por cliente y servidor). */

export const TIC_OPTION = "Trabajo de Integración Curricular";
export const UT_OPTION = "Unidad de Titulación";
export const COMPLEXIVO_OPTION = "Examen de carácter complexivo";

/** Todas las opciones que puede tener un registro. */
export const patApprovalOptions = [TIC_OPTION, UT_OPTION, COMPLEXIVO_OPTION] as const;

/** Opción que cada carrera asigna a sus estudiantes (fila 1 del formato). */
export const careerApprovalChoices = [TIC_OPTION, UT_OPTION] as const;

export const isComplexivo = (option: string | null | undefined) => option === COMPLEXIVO_OPTION;

/** Opciones que ve un estudiante según su carrera. */
export function approvalOptionsFor(career: { approval_option: string; offers_complexivo: boolean }): string[] {
  return career.offers_complexivo ? [career.approval_option, COMPLEXIVO_OPTION] : [career.approval_option];
}


/** Líneas de investigación institucionales (orden del formato). */
export const patResearchLines = [
  "Cultura Física y Desarrollo Humano",
  "Economía y Administración para el Desarrollo Sostenible",
  "Ciencias Sociales y Bienestar Humano",
  "Educación y Nuevos Escenarios de la Formación Profesional",
  "Biología, Ecología y Conservación de los Recursos Naturales",
  "Tecnologías de la Información y las Comunicaciones (TICs)",
  "Ingeniería, Industria, Construcción, Urbanismo y Arquitectura para un Desarrollo Sustentable y Sostenible",
  "Desarrollo e Innovación en el Sector Agropecuario, Agroindustrial, Pesquero y Acuícola",
  "Arte, Cultura y Patrimonio",
  "Salud y Calidad de Vida",
] as const;

/** Límites del formato: la propuesta sugiere 800 palabras y no puede pasar de 1.200. */
export const TITLE_MAX_WORDS = 25;
export const PROPOSAL_MIN_WORDS = 800;
export const PROPOSAL_MAX_WORDS = 1200;

export function countWords(text: string | null | undefined): number {
  return text ? text.trim().split(/\s+/).filter(Boolean).length : 0;
}

export const patModalities = [
  "Artículo científico",
  "Sistematización de experiencias",
  "Desarrollo o Implementación de proceso, producto, servicio, patente, software.",
] as const;

export const patArticulations = [
  {
    value: "investigacion",
    label: "Proyecto o programa de investigación",
    pdfLabel:
      "Trabajo de Integración Curricular se articula con proyectos y programas de Investigación:",
  },
  {
    value: "vinculacion",
    label: "Proyecto o programa de vinculación",
    pdfLabel:
      "Trabajo de Integración Curricular se articula con proyectos y programas de Vinculación:",
  },
  {
    value: "docencia",
    label: "Proyecto de asignatura (docencia)",
    pdfLabel:
      "Trabajo de Integración Curricular se articula con proyectos de asignaturas (Docencia):",
  },
] as const;

export type PatArticulation = (typeof patArticulations)[number]["value"];

export const patLevels = ["Séptimo", "Octavo", "Noveno", "Décimo", "Egresado/a"] as const;

/** Periodos académicos AAAA-1 / AAAA-2, del más reciente al más antiguo (los últimos 12 años). */
export function academicPeriods(now = new Date()): string[] {
  const year = now.getFullYear();
  const periods: string[] = [];
  for (let y = year; y > year - 12; y--) periods.push(`${y}-2`, `${y}-1`);
  return periods;
}

export const ACADEMIC_PERIOD_PATTERN = /^\d{4}-[12]$/;

export const patParallels = ["A", "B", "C", "D", "Único"] as const;

export const maritalStatuses = [
  "Soltero/a",
  "Casado/a",
  "Unión de hecho",
  "Divorciado/a",
  "Viudo/a",
] as const;

export const disabilityTypes = [
  "Visual",
  "Física",
  "Auditiva",
  "Intelectual",
  "Psicosocial",
  "Lenguaje",
  "Múltiple",
] as const;

export const ecuadorProvinces = [
  "Azuay", "Bolívar", "Cañar", "Carchi", "Chimborazo", "Cotopaxi", "El Oro",
  "Esmeraldas", "Galápagos", "Guayas", "Imbabura", "Loja", "Los Ríos", "Manabí",
  "Morona Santiago", "Napo", "Orellana", "Pastaza", "Pichincha", "Santa Elena",
  "Santo Domingo de los Tsáchilas", "Sucumbíos", "Tungurahua", "Zamora Chinchipe",
] as const;

/** Datos del formato que no están en la ficha del estudiante. */
export type Disability = { type: string; degree: number };

export type PatExtraData = {
  academicPeriod?: string;
  level?: string;
  parallel?: string;
  birthDate?: string;
  nationality?: string;
  maritalStatus?: string;
  province?: string;
  canton?: string;
  parish?: string;
  disabilities?: Disability[];
  hasNee?: boolean;
  neeDetail?: string;
};

export type ArticulationKey = "investigacion" | "vinculacion" | "docencia";
export type ArticulationDetails = Partial<Record<ArticulationKey, string>>;

/** Edad en años cumplidos a partir de una fecha AAAA-MM-DD. */
export function ageFrom(birthDate?: string | null): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}
