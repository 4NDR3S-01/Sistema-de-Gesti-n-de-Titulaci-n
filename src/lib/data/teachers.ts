import "server-only";
import { query, withTransaction } from "@/lib/db";
import type { Absence, ClosedDay } from "@/lib/schedule-rules";
import type { Teacher } from "@/lib/teacher-rules";

export type TeacherRow = Teacher & { is_active: boolean; email: string | null };

export async function listTeachers(options: { onlyActive?: boolean } = {}): Promise<TeacherRow[]> {
  return query<TeacherRow>(
    `SELECT id, name, title, email, is_active FROM teachers ${options.onlyActive ? "WHERE is_active" : ""} ORDER BY is_active DESC, name`,
  );
}

/** Falla con 23505 si ya existe un docente con ese nombre. */
export async function createTeacher(name: string, title: string | null, email: string | null = null): Promise<void> {
  await query("INSERT INTO teachers (name, title, email) VALUES ($1, $2, $3)", [name, title, email]);
}

/**
 * Los tribunales guardan el nombre del docente: al corregirlo se actualiza también en sus
 * tribunales, para que sigan contando como ocupado y se puedan reprogramar.
 */
export async function updateTeacher(id: number, name: string, title: string | null, email: string | null = null): Promise<void> {
  await withTransaction(async (client) => {
    const { rows } = await client.query<{ name: string }>("SELECT name FROM teachers WHERE id = $1 FOR UPDATE", [id]);
    await client.query("UPDATE teachers SET name = $1, title = $2, email = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4", [
      name,
      title,
      email,
      id,
    ]);
    const old = rows[0]?.name;
    if (!old || old === name) return;
    for (const column of ["tutor", "president", "member_one", "member_two"]) {
      await client.query(
        `UPDATE tribunals SET ${column} = $1 WHERE LOWER(REGEXP_REPLACE(TRIM(${column}), '\\s+', ' ', 'g')) = LOWER(REGEXP_REPLACE(TRIM($2), '\\s+', ' ', 'g'))`,
        [name, old],
      );
    }
  });
}

export async function setTeacherActive(id: number, isActive: boolean): Promise<void> {
  await query("UPDATE teachers SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", [isActive, id]);
}

export type AbsenceRow = Absence & { id: number; teacherId: number };

/** Permisos vigentes o futuros. */
export async function listAbsences(): Promise<AbsenceRow[]> {
  return query<AbsenceRow>(
    `SELECT a.id, a.teacher_id AS "teacherId", t.name AS teacher, to_char(a.start_date, 'YYYY-MM-DD') AS "from",
            to_char(a.end_date, 'YYYY-MM-DD') AS "to", a.reason
     FROM teacher_absences a JOIN teachers t ON t.id = a.teacher_id
     WHERE a.end_date >= (now() AT TIME ZONE 'America/Guayaquil')::date
     ORDER BY a.start_date, t.name`,
  );
}

export async function addAbsence(teacherId: number, from: string, to: string, reason: string): Promise<void> {
  await query("INSERT INTO teacher_absences (teacher_id, start_date, end_date, reason) VALUES ($1, $2, $3, $4)", [
    teacherId,
    from,
    to,
    reason,
  ]);
}

export async function deleteAbsence(id: number): Promise<void> {
  await query("DELETE FROM teacher_absences WHERE id = $1", [id]);
}

/** Días sin actividad desde hoy. */
export async function listClosedDays(): Promise<ClosedDay[]> {
  return query<ClosedDay>(
    `SELECT to_char(day, 'YYYY-MM-DD') AS date, label FROM closed_days
     WHERE day >= (now() AT TIME ZONE 'America/Guayaquil')::date ORDER BY day`,
  );
}

/** Falla con 23505 si ese día ya está registrado. */
export async function addClosedDay(date: string, label: string): Promise<void> {
  await query("INSERT INTO closed_days (day, label) VALUES ($1, $2)", [date, label]);
}

export async function deleteClosedDay(date: string): Promise<void> {
  await query("DELETE FROM closed_days WHERE day = $1", [date]);
}
