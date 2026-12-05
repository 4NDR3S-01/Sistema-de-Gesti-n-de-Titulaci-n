/**
 * Importación desde Excel: convierte las filas de la plantilla en datos y explica, fila por fila,
 * qué se guardará, qué ya existe y qué hay que corregir. Usa las mismas reglas que los formularios.
 */
import { classIssues, overlapMessage, overlappingClass, type ClassBlock } from "@/lib/class-rules";
import { teacherKey } from "@/lib/teacher-rules";
import { studentStaffSchema, teacherEmailSchema, teacherSchema } from "@/lib/validation";

export type SheetKind = "docentes" | "horarios" | "estudiantes";
/** Cada sección de importación tiene su propia plantilla: docentes (con sus horarios) y estudiantes. */
export type ImportGroup = "docentes" | "estudiantes";
export const GROUP_SHEETS: Record<ImportGroup, SheetKind[]> = { docentes: ["docentes", "horarios"], estudiantes: ["estudiantes"] };
export const isImportGroup = (value: unknown): value is ImportGroup => value === "docentes" || value === "estudiantes";
export type RowStatus = "new" | "skip" | "error";
export type PreviewRow<T> = { line: number; label: string; detail: string; status: RowStatus; messages: string[]; data?: T };

/** Encabezados de cada hoja (en este orden). Los marcados con * son obligatorios. */
export const SHEETS: Record<SheetKind, { title: string; columns: { header: string; width: number; example: string }[] }> = {
  docentes: {
    title: "Docentes",
    columns: [
      { header: "Nombre con su grado *", width: 34, example: "Ing. Ana Lucía Pérez Loor, Mg." },
      { header: "Título académico *", width: 42, example: "Magíster en Ingeniería de Software" },
      { header: "Correo", width: 32, example: "ana.perez@uleam.edu.ec" },
    ],
  },
  horarios: {
    title: "Horarios",
    columns: [
      { header: "Docente *", width: 34, example: "Ing. Ana Lucía Pérez Loor, Mg." },
      { header: "Día *", width: 12, example: "Lunes" },
      { header: "Desde *", width: 10, example: "07:00" },
      { header: "Hasta *", width: 10, example: "09:00" },
      { header: "Materia *", width: 34, example: "Bases de Datos" },
    ],
  },
  estudiantes: {
    title: "Estudiantes",
    columns: [
      { header: "Cédula *", width: 14, example: "1312345678" },
      { header: "Nombres *", width: 22, example: "María José" },
      { header: "Apellidos *", width: 22, example: "Zambrano Vélez" },
      { header: "Correo institucional *", width: 34, example: "e1312345678@live.uleam.edu.ec" },
      { header: "Carrera *", width: 30, example: "Software" },
      { header: "Nivel", width: 8, example: "8" },
      { header: "Paralelo", width: 10, example: "A" },
      { header: "Periodo académico", width: 18, example: "2026-2" },
      { header: "Año de ingreso", width: 15, example: "2022" },
      { header: "Celular", width: 14, example: "0987654321" },
    ],
  },
};

export const DAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().replace(/\s+/g, " ").toLowerCase();

/** Texto de una celda tal como la entrega la lectura del Excel (texto, número, fecha, enlace…). */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    // Excel guarda las horas como fechas de 1899: se toma solo la hora.
    return value.getUTCFullYear() < 1901
      ? `${String(value.getUTCHours()).padStart(2, "0")}:${String(value.getUTCMinutes()).padStart(2, "0")}`
      : value.toISOString().slice(0, 10);
  }
  if (typeof value === "object") {
    const cell = value as { text?: unknown; result?: unknown; richText?: { text: string }[]; hyperlink?: string };
    if (Array.isArray(cell.richText))
      return cell.richText
        .map((part) => part.text)
        .join("")
        .trim();
    if (cell.text !== undefined) return cellText(cell.text);
    if (cell.result !== undefined) return cellText(cell.result);
    return "";
  }
  return String(value).trim();
}

/** Cédula o celular: Excel quita el 0 inicial si la columna quedó como número. */
export function digits(text: string, length: number): string {
  const clean = text.replace(/[\s-]/g, "");
  return /^\d+$/.test(clean) && clean.length === length - 1 ? `0${clean}` : clean;
}

/** «7», «7:00», «07h00», «7.30» o una fracción de día de Excel → «07:00». Vacío si no se entiende. */
export function parseTime(text: string): string {
  const value = text.trim().toLowerCase();
  if (/^0?\.\d+$|^0$/.test(value)) {
    const minutes = Math.round(Number(value) * 24 * 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  }
  const match = value.match(/^(\d{1,2})(?:[:h.](\d{2}))?(?::\d{2})?\s*(?:h)?$/);
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** «Lunes», «miercoles», «MIÉ» o 1–5 → 1–5; 0 si no es un día hábil. */
export function parseWeekday(text: string): number {
  const value = plain(text);
  if (/^[1-5]$/.test(value)) return Number(value);
  const index = DAY_NAMES.findIndex((day) => plain(day).startsWith(value.slice(0, 3)) && value.length >= 2);
  return index + 1;
}

const isBlank = (cells: string[]) => cells.every((cell) => !cell);
const firstError = (errors: Record<string, string[] | undefined>) => Object.values(errors).flat().filter(Boolean) as string[];

// ---------- Docentes ----------

export type TeacherImport = { name: string; title: string; email: string | null };

export function previewTeachers(rows: string[][], existing: { name: string; email: string | null }[]): PreviewRow<TeacherImport>[] {
  const known = new Set(existing.map((teacher) => teacherKey(teacher.name)));
  const emails = new Map(existing.filter((t) => t.email).map((teacher) => [teacher.email!.toLowerCase(), teacher.name]));
  const seen = new Map<string, number>();
  const seenEmails = new Map<string, number>();
  const result: PreviewRow<TeacherImport>[] = [];

  rows.forEach((cells, index) => {
    if (isBlank(cells)) return;
    const line = index + 2;
    const [name = "", title = "", email = ""] = cells;
    const parsed = teacherSchema.safeParse({ name, title });
    const mail = teacherEmailSchema.safeParse(email);
    const messages = [
      ...(parsed.success ? [] : firstError(parsed.error.flatten().fieldErrors)),
      ...(mail.success ? [] : ["Correo no válido."]),
    ];
    const key = teacherKey(name);
    const row: PreviewRow<TeacherImport> = {
      line,
      label: name || "(sin nombre)",
      detail: [title, email].filter(Boolean).join(" · "),
      status: "new",
      messages,
    };

    if (key && seen.has(key)) messages.push(`Repetido en la fila ${seen.get(key)}.`);
    const lower = mail.success ? mail.data : undefined;
    if (lower && seenEmails.has(lower)) messages.push(`Correo repetido en la fila ${seenEmails.get(lower)}.`);
    if (lower && emails.has(lower) && teacherKey(emails.get(lower)!) !== key) messages.push(`El correo ya es de ${emails.get(lower)}.`);
    if (key) seen.set(key, line);
    if (lower) seenEmails.set(lower, line);

    if (messages.length) row.status = "error";
    else if (known.has(key)) {
      row.status = "skip";
      row.messages = ["Ya está en el catálogo: no se cambia."];
    } else if (parsed.success) row.data = { name: parsed.data.name, title: parsed.data.title ?? title, email: lower ?? null };
    result.push(row);
  });
  return result;
}

// ---------- Horarios ----------

export type ClassImport = { teacher: string; block: ClassBlock };

/**
 * `teachers` son los nombres del catálogo más los docentes nuevos de la misma importación.
 * `existing` son las clases ya guardadas por docente (clave: teacherKey).
 */
export function previewClasses(rows: string[][], teachers: string[], existing: Map<string, ClassBlock[]>): PreviewRow<ClassImport>[] {
  const catalog = new Map(teachers.map((name) => [teacherKey(name), name]));
  const planned = new Map<string, (ClassBlock & { line: number })[]>();
  const result: PreviewRow<ClassImport>[] = [];

  rows.forEach((cells, index) => {
    if (isBlank(cells)) return;
    const line = index + 2;
    const [teacherCell = "", dayCell = "", startCell = "", endCell = "", subject = ""] = cells;
    const block: ClassBlock = {
      weekday: parseWeekday(dayCell),
      start: parseTime(startCell),
      end: parseTime(endCell),
      subject: subject.trim(),
    };
    const teacher = catalog.get(teacherKey(teacherCell));
    const day = DAY_NAMES[block.weekday - 1];
    const row: PreviewRow<ClassImport> = {
      line,
      label: `${teacherCell || "(sin docente)"}: ${block.subject || "(sin materia)"}`,
      detail: `${day ?? dayCell} ${block.start || startCell}–${block.end || endCell}`,
      status: "new",
      messages: [],
    };
    if (!teacher) row.messages.push(teacherCell ? `«${teacherCell}» no está en el catálogo ni en la hoja Docentes.` : "Falta el docente.");
    if (!block.start && startCell) row.messages.push(`No se entiende la hora «${startCell}» (usa 07:00).`);
    if (!block.end && endCell) row.messages.push(`No se entiende la hora «${endCell}» (usa 09:00).`);
    row.messages.push(...Object.values(classIssues(block)));

    if (!row.messages.length && teacher) {
      const key = teacherKey(teacher);
      const saved = existing.get(key) ?? [];
      const same = saved.find((c) => c.weekday === block.weekday && c.start === block.start && c.end === block.end);
      const inFile = overlappingClass(planned.get(key) ?? [], block) as (ClassBlock & { line: number }) | null;
      if (same) {
        row.status = "skip";
        row.messages = ["Esa clase ya está en su horario."];
      } else if (inFile) row.messages.push(`Se cruza con la fila ${inFile.line} (${inFile.subject}).`);
      else {
        const clash = overlappingClass(saved, block);
        if (clash) row.messages.push(overlapMessage(clash));
      }
      if (!row.messages.length || row.status === "skip") {
        if (row.status !== "skip") row.data = { teacher, block };
        planned.set(key, [...(planned.get(key) ?? []), { ...block, id: -line, line }]);
      }
    }
    if (row.status !== "skip" && row.messages.length) row.status = "error";
    result.push(row);
  });
  return result;
}

// ---------- Estudiantes ----------

export type StudentImport = {
  cedula: string;
  name: string;
  lastname: string;
  email: string;
  careerId: number;
  semester?: number;
  parallel?: string;
  academicPeriod?: string;
  enrollmentYear?: number;
  phone?: string;
};

export function previewStudents(
  rows: string[][],
  careers: { id: number; name: string }[],
  existing: { email: string; cedula: string | null }[],
): PreviewRow<StudentImport>[] {
  const careerByName = new Map<string, number>();
  for (const career of careers) {
    careerByName.set(plain(career.name), career.id);
    careerByName.set(plain(career.name.replace(/^carrera( de)? /i, "")), career.id);
  }
  const byEmail = new Map(existing.map((student) => [student.email.toLowerCase(), student.cedula]));
  const byCedula = new Map(existing.filter((s) => s.cedula).map((student) => [student.cedula!, student.email.toLowerCase()]));
  const seenEmail = new Map<string, number>();
  const seenCedula = new Map<string, number>();
  const result: PreviewRow<StudentImport>[] = [];

  rows.forEach((cells, index) => {
    if (isBlank(cells)) return;
    const line = index + 2;
    const [
      cedulaCell = "",
      name = "",
      lastname = "",
      emailCell = "",
      careerCell = "",
      semester = "",
      parallel = "",
      period = "",
      year = "",
      phone = "",
    ] = cells;
    const cedula = digits(cedulaCell, 10);
    const email = emailCell.trim().toLowerCase();
    const careerId = careerByName.get(plain(careerCell));
    const parallelValue = parallel ? (plain(parallel) === "unico" ? "Único" : parallel.trim().toUpperCase()) : "";
    const parsed = studentStaffSchema.safeParse({
      name,
      lastname,
      email,
      cedula,
      careerId: careerId ?? "",
      semester,
      parallel: parallelValue,
      academicPeriod: period,
      enrollmentYear: year,
      phone: phone ? digits(phone, 10) : "",
      curriculumChanges: "",
    });
    const errors = parsed.success ? {} : parsed.error.flatten().fieldErrors;
    if (!careerId) delete errors.careerId;
    const messages = firstError(errors);
    if (!careerId) messages.unshift(careerCell ? `La carrera «${careerCell}» no existe.` : "Falta la carrera.");

    const row: PreviewRow<StudentImport> = {
      line,
      label: `${name} ${lastname}`.trim() || "(sin nombre)",
      detail: [cedula, email].filter(Boolean).join(" · "),
      status: "new",
      messages,
    };
    if (email && seenEmail.has(email)) messages.push(`Correo repetido en la fila ${seenEmail.get(email)}.`);
    if (cedula && seenCedula.has(cedula)) messages.push(`Cédula repetida en la fila ${seenCedula.get(cedula)}.`);
    if (email) seenEmail.set(email, line);
    if (cedula) seenCedula.set(cedula, line);

    const sameStudent = byEmail.has(email) && byEmail.get(email) === cedula;
    if (!messages.length && sameStudent) {
      row.status = "skip";
      row.messages = ["Ya está registrado: no se cambia."];
    } else {
      if (byEmail.has(email)) messages.push("Ese correo ya es de otra cuenta.");
      else if (byCedula.has(cedula)) messages.push(`Esa cédula ya está registrada con ${byCedula.get(cedula)}.`);
      if (messages.length) row.status = "error";
      else if (parsed.success) {
        const data = parsed.data;
        row.data = {
          cedula: data.cedula,
          name: data.name,
          lastname: data.lastname,
          email: data.email,
          careerId: data.careerId,
          semester: data.semester,
          parallel: data.parallel,
          academicPeriod: data.academicPeriod,
          enrollmentYear: data.enrollmentYear,
          phone: data.phone ?? undefined,
        };
      }
    }
    result.push(row);
  });
  return result;
}
