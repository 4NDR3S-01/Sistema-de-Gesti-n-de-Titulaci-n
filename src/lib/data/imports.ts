import "server-only";
import { query, withTransaction } from "@/lib/db";
import type { ClassBlock } from "@/lib/class-rules";
import {
  previewClasses,
  previewStudents,
  previewTeachers,
  type ClassImport,
  type PreviewRow,
  type SheetKind,
  type StudentImport,
  type TeacherImport,
} from "@/lib/import-rules";
import { teacherKey } from "@/lib/teacher-rules";

/** Las cuentas importadas no tienen contraseña: el estudiante la crea con «¿Olvidaste tu contraseña?». */
const NO_PASSWORD = "!importado-sin-contrasena";

export type ImportPreview = {
  docentes: PreviewRow<TeacherImport>[];
  horarios: PreviewRow<ClassImport>[];
  estudiantes: PreviewRow<StudentImport>[];
};

/** Revisa todas las hojas contra lo que ya hay en la base. */
export async function previewImport(sheets: Record<SheetKind, string[][]>): Promise<ImportPreview> {
  const [teachers, classes, careers, students] = await Promise.all([
    query<{ name: string; email: string | null }>("SELECT name, email FROM teachers"),
    query<ClassBlock & { teacher: string }>(
      `SELECT t.name AS teacher, c.id, c.weekday, to_char(c.start_time, 'HH24:MI') AS start, to_char(c.end_time, 'HH24:MI') AS "end", c.subject
       FROM teacher_classes c JOIN teachers t ON t.id = c.teacher_id`,
    ),
    query<{ id: number; name: string }>(
      "SELECT c.id, c.name FROM careers c JOIN faculties f ON f.id = c.faculty_id WHERE c.is_active AND f.is_active",
    ),
    query<{ email: string; cedula: string | null }>("SELECT u.email, s.cedula FROM users u LEFT JOIN students s ON s.user_id = u.id"),
  ]);

  const docentes = previewTeachers(sheets.docentes, teachers);
  const names = [...teachers.map((teacher) => teacher.name), ...docentes.filter((row) => row.data).map((row) => row.data!.name)];
  const byTeacher = new Map<string, ClassBlock[]>();
  for (const item of classes) {
    const key = teacherKey(item.teacher);
    byTeacher.set(key, [...(byTeacher.get(key) ?? []), item]);
  }
  return {
    docentes,
    horarios: previewClasses(sheets.horarios, names, byTeacher),
    estudiantes: previewStudents(sheets.estudiantes, careers, students),
  };
}

export type ImportCounts = { docentes: number; horarios: number; estudiantes: number };

/** Guarda solo las filas nuevas y válidas, todo o nada. */
export async function saveImport(preview: ImportPreview): Promise<ImportCounts> {
  return withTransaction(async (client) => {
    const counts: ImportCounts = { docentes: 0, horarios: 0, estudiantes: 0 };
    for (const row of preview.docentes) {
      if (!row.data) continue;
      await client.query("INSERT INTO teachers (name, title, email) VALUES ($1, $2, $3)", [row.data.name, row.data.title, row.data.email]);
      counts.docentes++;
    }

    const classes = preview.horarios.filter((row) => row.data);
    if (classes.length) {
      const { rows } = await client.query<{ id: number; name: string }>("SELECT id, name FROM teachers FOR UPDATE");
      const ids = new Map(rows.map((teacher) => [teacherKey(teacher.name), teacher.id]));
      for (const row of classes) {
        const { teacher, block } = row.data!;
        await client.query(
          "INSERT INTO teacher_classes (teacher_id, weekday, start_time, end_time, subject, is_demo) VALUES ($1, $2, $3, $4, $5, FALSE)",
          [ids.get(teacherKey(teacher)), block.weekday, block.start, block.end, block.subject.replace(/\s+/g, " ")],
        );
        counts.horarios++;
      }
    }

    for (const row of preview.estudiantes) {
      if (!row.data) continue;
      const data = row.data;
      const user = await client.query<{ id: number }>(
        `INSERT INTO users (name, lastname, email, password_hash, role_id)
         VALUES ($1, $2, $3, $4, (SELECT id FROM roles WHERE name = 'STUDENT')) RETURNING id`,
        [data.name, data.lastname, data.email, NO_PASSWORD],
      );
      await client.query(
        `INSERT INTO students (user_id, cedula, career_id, semester, phone, enrollment_year, parallel, academic_period)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          user.rows[0].id,
          data.cedula,
          data.careerId,
          data.semester ?? null,
          data.phone ?? null,
          data.enrollmentYear ?? null,
          data.parallel ?? null,
          data.academicPeriod ?? null,
        ],
      );
      counts.estudiantes++;
    }
    return counts;
  });
}
