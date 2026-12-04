import AdmZip from "adm-zip";

/**
 * Memorándum de convocatoria a la defensa (plantilla Word de la comisión académica).
 * La plantilla es el .docx original con marcadores {{clave}} en lugar de los datos;
 * aquí solo se reemplazan esos textos, sin tocar formato, membrete ni imágenes.
 */

export type MemoStudent = { name: string; lastname: string; sex: string | null };

export type MemoData = {
  /** Número completo, p. ej. Uleam-FCVT-CA-2026-2-16. */
  number: string;
  /** Fecha del memorándum, AAAA-MM-DD. */
  memoDate: string;
  president: string;
  memberOne: string;
  memberTwo: string;
  tutor: string;
  students: MemoStudent[];
  career: string;
  title: string;
  /** Fecha de la defensa, AAAA-MM-DD. */
  defenseDate: string;
  /** Hora de la defensa, HH:MM. */
  defenseTime: string;
  place: string;
  signerName: string;
  signerRole: string;
  signerCareer: string;
  preparedBy: string;
};

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "2026-11-12" → "12 de noviembre del 2026", como en la plantilla. */
export function memoDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} de ${MONTHS[month - 1]} del ${year}`;
}

/** "11:00" → "11H00". */
export function memoTime(time: string): string {
  return time.slice(0, 5).replace(":", "H");
}

/** Abreviatura del grado de cuarto nivel a partir del título del catálogo de docentes. */
export function degreeSuffix(title: string | null | undefined): string {
  const value = title?.trim() ?? "";
  if (!value) return "";
  if (/^(ph\.?\s?d|doctor|doctora|dr\.?|dra\.?)\b/i.test(value)) return "Ph.D.";
  if (/^(mag[ií]ster|m[aá]ster|magister|msc|m\.sc|mg)\b/i.test(value)) return "Mg.";
  // Ya viene abreviado (Mg., PhD., MSc.).
  return value.length <= 10 ? value : "";
}

/** "Ing. Aldo Mendoza González" + "Magíster en …" → "Ing. Aldo Mendoza González, Mg.". */
export function teacherLine(name: string, title: string | null | undefined): string {
  const suffix = degreeSuffix(title);
  const clean = name.trim().replace(/\s+/g, " ");
  return suffix && !clean.toLowerCase().endsWith(suffix.toLowerCase()) ? `${clean}, ${suffix}` : clean;
}

const courtesy = (sex: string | null) => (sex === "FEMENINO" ? "Srta. " : sex === "MASCULINO" ? "Sr. " : "");

const joinNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;

/** Reemplazos de la plantilla (texto plano; se escapa al insertarlo). */
export function memoFields(data: MemoData): Record<string, string> {
  const students = data.students;
  const plural = students.length > 1;
  return {
    numero: data.number.trim(),
    presidente: data.president,
    miembro1: data.memberOne,
    miembro2: data.memberTwo,
    tutor: data.tutor,
    para_estudiantes: `${joinNames(students.map((s) => `${courtesy(s.sex)}${s.name} ${s.lastname}`.trim()))}.`,
    rol_estudiante: plural ? "Estudiantes " : "Estudiante ",
    carrera: data.career,
    fecha_memo: memoDate(data.memoDate),
    etiqueta_estudiantes: plural ? "Estudiantes:" : "Estudiante:",
    estudiantes: students.map((s) => `${s.lastname} ${s.name}`.toLocaleUpperCase("es")).join(", "),
    tema: data.title.trim().replace(/\s+/g, " "),
    fecha_defensa: memoDate(data.defenseDate),
    hora: memoTime(data.defenseTime),
    lugar: data.place,
    firma_nombre: data.signerName.trim(),
    firma_cargo: data.signerRole.trim(),
    firma_carrera: data.signerCareer.trim(),
    elaborado_por: data.preparedBy.trim(),
  };
}

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Rellena la plantilla .docx con los datos y devuelve el archivo Word. */
export function buildTribunalMemo(template: Buffer, data: MemoData): Buffer {
  const fields = memoFields(data);
  const zip = new AdmZip(template);
  const entry = zip.getEntry("word/document.xml");
  if (!entry) throw new Error("La plantilla no tiene word/document.xml");
  const xml = entry.getData().toString("utf8");
  const filled = xml.replace(/\{\{([a-z_0-9]+)\}\}/g, (marker, key: string) =>
    key in fields ? escapeXml(fields[key]) : marker,
  );
  zip.updateFile(entry, Buffer.from(filled, "utf8"));
  return zip.toBuffer();
}
