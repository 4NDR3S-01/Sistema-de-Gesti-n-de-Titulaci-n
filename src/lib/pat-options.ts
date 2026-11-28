/** Opciones del formato institucional PAT-04-F-002 (compartidas por cliente y servidor). */

export const TIC_OPTION = "Trabajo de Integración Curricular";

export const patApprovalOptions = [TIC_OPTION, "Unidad de Titulación"] as const;

/** Solo el Trabajo de Integración Curricular lleva modalidad, propuesta, línea y articulación. */
export const isTic = (approvalOption: string | null | undefined) => approvalOption === TIC_OPTION;

export const NOT_APPLICABLE = "No aplica";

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

/** Límites del formato. */
export const TITLE_MAX_WORDS = 12;
export const PROPOSAL_MIN_WORDS = 800;
export const PROPOSAL_MAX_WORDS = 1200;

export function countWords(text: string | null | undefined): number {
  return text ? text.trim().split(/\s+/).filter(Boolean).length : 0;
}

export const patModalities = [
  "Análisis de casos",
  "Desarrollo o Implementación de proceso, producto, servicio, patente, software.",
  "Dispositivos tecnológicos",
  "Emprendimientos",
  "Ensayos o artículos académicos",
  "Escritura de Artículo Científico o Capítulo de Libro",
  "Estudio de caso",
  "Estudios comparados",
  "Etnografías",
  "Modelos de negocios",
  "Prácticas de investigación y/o intervención",
  "Productos o presentaciones artísticas",
  "Propuestas metodológicas",
  "Propuestas tecnológicas",
  "Proyecto de emprendimiento",
  "Proyecto de inversión",
  "Proyectos de investigación",
  "Proyectos Integradores",
  "Proyectos técnicos",
  "Servicio social educativo",
  "Sistematización de experiencias",
  "TEFL Application Process",
  "TEFL in Community Service (Servicio Social Comunitario)",
  "Trabajos experimentales",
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

export const patLevels = [
  "Séptimo nivel",
  "Octavo nivel",
  "Noveno nivel",
  "Décimo nivel",
  "Egresado/a",
] as const;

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
