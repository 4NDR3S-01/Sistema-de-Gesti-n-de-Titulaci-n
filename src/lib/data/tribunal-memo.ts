import "server-only";
import { query } from "@/lib/db";
import { listTeachers } from "@/lib/data/teachers";
import type { MemoStudent } from "@/lib/tribunal-memo";
import { teacherLine, type MemoCatalogs } from "@/lib/tribunal-memo-rules";

/** Lo que el memorándum de convocatoria necesita de un tribunal (publicado o borrador). */
export type TribunalMemoSource = {
  id: number;
  defense_date: string | null;
  defense_time: string | null;
  place: string | null;
  tutor: string | null;
  president: string | null;
  member_one: string | null;
  member_two: string | null;
  career: string;
  title: string;
  students: MemoStudent[];
  /** Título académico de cada docente del catálogo, por nombre en minúsculas. */
  titles: Record<string, string | null>;
};

export async function getTribunalMemoSource(id: number): Promise<TribunalMemoSource | null> {
  const [row] = await query<Omit<TribunalMemoSource, "titles">>(
    `SELECT t.id, to_char(t.defense_date, 'YYYY-MM-DD') AS defense_date, to_char(t.defense_time, 'HH24:MI') AS defense_time,
            t.place, t.tutor, t.president, t.member_one, t.member_two, c.name AS career, r.title,
            COALESCE((SELECT json_agg(json_build_object('name', mu.name, 'lastname', mu.lastname, 'sex', ms.sex) ORDER BY m.role, m.id)
                      FROM pat_members m JOIN students ms ON ms.id = m.student_id JOIN users mu ON mu.id = ms.user_id
                      WHERE m.registration_id = r.id AND m.status = 'ACCEPTED'), '[]'::json) AS students
     FROM tribunals t
     JOIN pat_registrations r ON r.id = t.registration_id
     JOIN students s ON s.id = r.student_id
     JOIN careers c ON c.id = s.career_id
     WHERE t.id = $1`,
    [id],
  );
  if (!row) return null;
  const names = [row.tutor, row.president, row.member_one, row.member_two].filter((name): name is string => !!name);
  const teachers = names.length
    ? await query<{ name: string; title: string | null }>(
        `SELECT LOWER(REGEXP_REPLACE(TRIM(name), '\\s+', ' ', 'g')) AS name, title FROM teachers
         WHERE LOWER(REGEXP_REPLACE(TRIM(name), '\\s+', ' ', 'g')) = ANY($1::text[])`,
        [names.map((name) => name.trim().replace(/\s+/g, " ").toLowerCase())],
      )
    : [];
  return { ...row, titles: Object.fromEntries(teachers.map((teacher) => [teacher.name, teacher.title])) };
}

/** Docentes activos (como van sobre la firma) y carreras activas, para revisar lo elegido. */
export async function getMemoCatalogs(): Promise<MemoCatalogs> {
  const [teachers, careers] = await Promise.all([
    listTeachers({ onlyActive: true }),
    query<{ name: string }>(
      "SELECT c.name FROM careers c JOIN faculties f ON f.id = c.faculty_id WHERE c.is_active AND f.is_active ORDER BY c.name",
    ),
  ]);
  return {
    signers: teachers.map((teacher) => teacherLine(teacher.name, teacher.title)),
    careers: careers.map((career) => career.name),
  };
}
