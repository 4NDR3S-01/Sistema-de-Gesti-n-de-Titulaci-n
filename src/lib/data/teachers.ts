import "server-only";
import { query, withTransaction } from "@/lib/db";
import type { Absence, ClosedDay } from "@/lib/schedule-rules";
import type { Teacher } from "@/lib/teacher-rules";
import { classIssues, overlapMessage, overlappingClass, type ClassBlock } from "@/lib/class-rules";

export type TeacherRow = Teacher & { is_active: boolean; email: string | null };

export async function listTeachers(options: { onlyActive?: boolean } = {}): Promise<TeacherRow[]> {
  return query<TeacherRow>(
    `SELECT id, name, title, email, is_active FROM teachers ${options.onlyActive ? "WHERE is_active" : ""} ORDER BY is_active DESC, name`,
  );
}

/** Falla con 23505 si ya existe un docente con ese nombre. */
export async function createTeacher(name: string, title: string | null, email: string | null = null): Promise<number> {
  const [row] = await query<{ id: number }>("INSERT INTO teachers (name, title, email) VALUES ($1, $2, $3) RETURNING id", [name, title, email]);
  return row.id;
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

// ---------- Horario de clases ----------

export type ClassRow = Required<Pick<ClassBlock, "id">> & ClassBlock & { isDemo: boolean };

export async function listClasses(teacherId: number): Promise<ClassRow[]> {
  return query<ClassRow>(
    `SELECT id, weekday, to_char(start_time, 'HH24:MI') AS start, to_char(end_time, 'HH24:MI') AS "end", subject, is_demo AS "isDemo"
     FROM teacher_classes WHERE teacher_id = $1 ORDER BY weekday, start_time`,
    [teacherId],
  );
}

type ClassField = "weekday" | "start" | "end" | "subject" | "form";
export type SaveClassResult = { ok: true } | { ok: false; field: ClassField; message: string };

/**
 * Agrega o cambia una clase. Bloquea al docente mientras revisa los cruces: dos personas
 * guardando a la vez no pueden dejar clases superpuestas.
 */
export async function saveClass(teacherId: number, block: ClassBlock): Promise<SaveClassResult> {
  const issues = classIssues(block);
  const first = Object.entries(issues)[0] as [ClassField, string] | undefined;
  if (first) return { ok: false, field: first[0], message: first[1] };
  return withTransaction(async (client) => {
    const teacher = await client.query("SELECT id FROM teachers WHERE id = $1 FOR UPDATE", [teacherId]);
    if (!teacher.rowCount) return { ok: false, field: "form", message: "El docente ya no existe." } as const;
    const { rows } = await client.query<ClassBlock>(
      `SELECT id, weekday, to_char(start_time, 'HH24:MI') AS start, to_char(end_time, 'HH24:MI') AS "end", subject
       FROM teacher_classes WHERE teacher_id = $1`,
      [teacherId],
    );
    const other = overlappingClass(rows, block);
    if (other) return { ok: false, field: "start", message: overlapMessage(other) } as const;
    const subject = block.subject.trim().replace(/\s+/g, " ");
    if (block.id) {
      // Una clase de ejemplo que se corrige pasa a ser real.
      const updated = await client.query(
        `UPDATE teacher_classes SET weekday = $3, start_time = $4, end_time = $5, subject = $6, is_demo = FALSE
         WHERE id = $1 AND teacher_id = $2`,
        [block.id, teacherId, block.weekday, block.start, block.end, subject],
      );
      if (!updated.rowCount) return { ok: false, field: "form", message: "Esa clase ya no existe: otra persona la quitó." } as const;
    } else {
      await client.query(
        "INSERT INTO teacher_classes (teacher_id, weekday, start_time, end_time, subject, is_demo) VALUES ($1, $2, $3, $4, $5, FALSE)",
        [teacherId, block.weekday, block.start, block.end, subject],
      );
    }
    return { ok: true } as const;
  });
}

export async function deleteClass(teacherId: number, classId: number): Promise<boolean> {
  const rows = await query<{ id: number }>("DELETE FROM teacher_classes WHERE id = $1 AND teacher_id = $2 RETURNING id", [classId, teacherId]);
  return rows.length > 0;
}

/** Quita las clases de ejemplo (cargadas para probar) de un docente. */
export async function clearDemoClasses(teacherId: number): Promise<number> {
  const rows = await query<{ id: number }>("DELETE FROM teacher_classes WHERE teacher_id = $1 AND is_demo RETURNING id", [teacherId]);
  return rows.length;
}

/**
 * Elimina un docente del catálogo. No se permite si integra una defensa próxima o un borrador
 * (hay que reemplazarlo primero); su nombre queda en el historial de defensas pasadas.
 */
export async function deleteTeacher(id: number): Promise<{ ok: true } | { ok: false; message: string }> {
  return withTransaction(async (client) => {
    const { rows } = await client.query<{ name: string }>("SELECT name FROM teachers WHERE id = $1 FOR UPDATE", [id]);
    if (!rows.length) return { ok: false, message: "El docente ya no existe." };
    const key = rows[0].name.trim().replace(/\s+/g, " ").toLowerCase();
    const { rows: busy } = await client.query<{ student: string }>(
      `SELECT u.name || ' ' || u.lastname AS student
       FROM tribunals t JOIN pat_registrations r ON r.id = t.registration_id
       JOIN students s ON s.id = r.student_id JOIN users u ON u.id = s.user_id
       WHERE (t.status = 'DRAFT' OR t.defense_date >= (now() AT TIME ZONE 'America/Guayaquil')::date)
         AND $1 IN (lower(regexp_replace(trim(t.tutor), '\\s+', ' ', 'g')), lower(regexp_replace(trim(t.president), '\\s+', ' ', 'g')),
                    lower(regexp_replace(trim(t.member_one), '\\s+', ' ', 'g')), lower(regexp_replace(trim(t.member_two), '\\s+', ' ', 'g')))
       ORDER BY 1 LIMIT 5`,
      [key],
    );
    if (busy.length) {
      return {
        ok: false,
        message: `${rows[0].name} está en tribunales próximos o en borrador (${busy.map((b) => b.student).join(", ")}). Reemplázalo ahí primero, o desactívalo.`,
      };
    }
    await client.query("DELETE FROM teachers WHERE id = $1", [id]);
    return { ok: true };
  });
}

/** Cuántas clases tiene cada docente (y si alguna es de ejemplo), para la lista. */
export async function classSummary(): Promise<Map<number, { count: number; demo: boolean }>> {
  const rows = await query<{ teacher_id: number; count: number; demo: boolean }>(
    "SELECT teacher_id, count(*)::int AS count, bool_or(is_demo) AS demo FROM teacher_classes GROUP BY teacher_id",
  );
  return new Map(rows.map((row) => [row.teacher_id, { count: row.count, demo: row.demo }]));
}
