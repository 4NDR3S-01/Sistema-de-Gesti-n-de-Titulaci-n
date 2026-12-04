import "server-only";
import { query } from "@/lib/db";
import { addEvent } from "@/lib/data/pat";
import type { ClassBlock, DefenseBlock } from "@/lib/schedule-rules";

export type TribunalRow = {
  id: number;
  registration_id: number;
  defense_date: string;
  defense_time: string;
  place: string;
  tutor: string;
  president: string;
  member_one: string;
  member_two: string;
  student_name: string;
  cedula: string | null;
  career: string;
  title: string;
};

/** Tema aprobado sin convocatoria publicada (puede tener un borrador a medio armar). */
export type ApprovedWithoutTribunal = {
  registration_id: number;
  student_name: string;
  cedula: string | null;
  career: string;
  title: string;
  requested_tutor: string | null;
  approved_at: string | null;
  draft_id: number | null;
  defense_date: string | null;
  defense_time: string | null;
  place: string | null;
  tutor: string | null;
  president: string | null;
  member_one: string | null;
  member_two: string | null;
};

export type TribunalFields = {
  defenseDate: string | null;
  defenseTime: string | null;
  place: string | null;
  tutor: string | null;
  president: string | null;
  memberOne: string | null;
  memberTwo: string | null;
};

const published = "t.status = 'PUBLISHED'";

// Fecha y hora como texto para no depender de la zona horaria del servidor.
const tribunalSelect = `
  SELECT t.id, t.registration_id,
         to_char(t.defense_date, 'YYYY-MM-DD') AS defense_date,
         to_char(t.defense_time, 'HH24:MI') AS defense_time,
         t.place, t.tutor, t.president, t.member_one, t.member_two,
         (SELECT string_agg(mu.name || ' ' || mu.lastname, ' y ' ORDER BY m.role, m.id)
          FROM pat_members m JOIN students ms ON ms.id = m.student_id JOIN users mu ON mu.id = ms.user_id
          WHERE m.registration_id = r.id AND m.status = 'ACCEPTED') AS student_name, s.cedula, c.name AS career, r.title
  FROM tribunals t
  JOIN pat_registrations r ON r.id = t.registration_id
  JOIN students s ON s.id = r.student_id
  JOIN careers c ON c.id = s.career_id`;

/** Convocatorias publicadas (las que ven los estudiantes). */
export async function listTribunals(): Promise<TribunalRow[]> {
  return query<TribunalRow>(`${tribunalSelect} WHERE ${published} ORDER BY t.defense_date, t.defense_time`);
}

export async function getTribunalByStudent(studentId: number): Promise<TribunalRow | null> {
  const [row] = await query<TribunalRow>(
    `${tribunalSelect}
     WHERE ${published} AND EXISTS (SELECT 1 FROM pat_members m
                   WHERE m.registration_id = r.id AND m.student_id = $1 AND m.status = 'ACCEPTED')`,
    [studentId],
  );
  return row ?? null;
}

export async function getTribunalByRegistration(registrationId: number): Promise<TribunalRow | null> {
  const [row] = await query<TribunalRow>(`${tribunalSelect} WHERE ${published} AND t.registration_id = $1`, [registrationId]);
  return row ?? null;
}

export async function listApprovedWithoutTribunal(): Promise<ApprovedWithoutTribunal[]> {
  return query<ApprovedWithoutTribunal>(
    `SELECT r.id AS registration_id, (SELECT string_agg(mu.name || ' ' || mu.lastname, ' y ' ORDER BY m.role, m.id)
          FROM pat_members m JOIN students ms ON ms.id = m.student_id JOIN users mu ON mu.id = ms.user_id
          WHERE m.registration_id = r.id AND m.status = 'ACCEPTED') AS student_name,
            s.cedula, c.name AS career, r.title, r.requested_tutor, r.reviewed_at::text AS approved_at,
            t.id AS draft_id, to_char(t.defense_date, 'YYYY-MM-DD') AS defense_date, to_char(t.defense_time, 'HH24:MI') AS defense_time,
            t.place, t.tutor, t.president, t.member_one, t.member_two
     FROM pat_registrations r
     JOIN students s ON s.id = r.student_id
     JOIN careers c ON c.id = s.career_id
     LEFT JOIN tribunals t ON t.registration_id = r.id
     WHERE r.status = 'APPROVED' AND (t.id IS NULL OR t.status = 'DRAFT')
     ORDER BY r.reviewed_at`,
  );
}

const detailOf = (fields: TribunalFields) => `${fields.defenseDate} ${fields.defenseTime}, ${fields.place}`;

const values = (registrationId: number, fields: TribunalFields) => [
  registrationId,
  fields.defenseDate,
  fields.defenseTime,
  fields.place,
  fields.tutor,
  fields.president,
  fields.memberOne,
  fields.memberTwo,
];

/**
 * Guarda el borrador del tribunal (crea o actualiza). El estudiante no lo ve.
 * Devuelve false si el tema no está aprobado o ya tiene una convocatoria publicada.
 */
export async function saveTribunalDraft(registrationId: number, fields: TribunalFields, actorId: number): Promise<boolean> {
  const rows = await query<{ id: number }>(
    `INSERT INTO tribunals (registration_id, defense_date, defense_time, place, tutor, president, member_one, member_two, created_by, status)
     SELECT r.id, $2, $3, $4, $5, $6, $7, $8, $9, 'DRAFT'
     FROM pat_registrations r WHERE r.id = $1 AND r.status = 'APPROVED'
     ON CONFLICT (registration_id) DO UPDATE SET
       defense_date = EXCLUDED.defense_date, defense_time = EXCLUDED.defense_time, place = EXCLUDED.place,
       tutor = EXCLUDED.tutor, president = EXCLUDED.president, member_one = EXCLUDED.member_one,
       member_two = EXCLUDED.member_two, updated_at = CURRENT_TIMESTAMP
     WHERE tribunals.status = 'DRAFT'
     RETURNING id`,
    [...values(registrationId, fields), actorId],
  );
  return rows.length > 0;
}

/** Publica la convocatoria (desde un borrador o directamente). Recién ahora la ve el estudiante. */
export async function publishTribunal(registrationId: number, fields: TribunalFields, actorId: number): Promise<boolean> {
  const rows = await query<{ id: number }>(
    `INSERT INTO tribunals (registration_id, defense_date, defense_time, place, tutor, president, member_one, member_two, created_by, status, published_at)
     SELECT r.id, $2, $3, $4, $5, $6, $7, $8, $9, 'PUBLISHED', CURRENT_TIMESTAMP
     FROM pat_registrations r WHERE r.id = $1 AND r.status = 'APPROVED'
     ON CONFLICT (registration_id) DO UPDATE SET
       defense_date = EXCLUDED.defense_date, defense_time = EXCLUDED.defense_time, place = EXCLUDED.place,
       tutor = EXCLUDED.tutor, president = EXCLUDED.president, member_one = EXCLUDED.member_one,
       member_two = EXCLUDED.member_two, status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE tribunals.status = 'DRAFT'
     RETURNING id`,
    [...values(registrationId, fields), actorId],
  );
  if (rows.length) await addEvent(registrationId, actorId, "TRIBUNAL_ASSIGNED", detailOf(fields));
  return rows.length > 0;
}

/** Cambia fecha, hora, lugar o docentes de una convocatoria publicada. */
export async function rescheduleTribunal(registrationId: number, fields: TribunalFields, actorId: number): Promise<boolean> {
  const rows = await query<{ id: number }>(
    `UPDATE tribunals SET defense_date = $2, defense_time = $3, place = $4, tutor = $5, president = $6,
            member_one = $7, member_two = $8, updated_at = CURRENT_TIMESTAMP
     WHERE registration_id = $1 AND status = 'PUBLISHED'
     RETURNING id`,
    values(registrationId, fields),
  );
  if (rows.length) await addEvent(registrationId, actorId, "TRIBUNAL_RESCHEDULED", detailOf(fields));
  return rows.length > 0;
}

/**
 * Anula la convocatoria o descarta el borrador. Devuelve el registro y si estaba publicada
 * (solo entonces se avisa al estudiante), o null si ya no existía.
 */
export async function deleteTribunal(id: number, actorId: number): Promise<{ registrationId: number; wasPublished: boolean } | null> {
  const rows = await query<{ registration_id: number; status: string }>(
    "DELETE FROM tribunals WHERE id = $1 RETURNING registration_id, status",
    [id],
  );
  if (!rows[0]) return null;
  const wasPublished = rows[0].status === "PUBLISHED";
  if (wasPublished) await addEvent(rows[0].registration_id, actorId, "TRIBUNAL_REMOVED");
  return { registrationId: rows[0].registration_id, wasPublished };
}

/** Registro al que pertenece un tribunal. */
export async function registrationOfTribunal(id: number): Promise<number | null> {
  const [row] = await query<{ registration_id: number }>("SELECT registration_id FROM tribunals WHERE id = $1", [id]);
  return row?.registration_id ?? null;
}

/** Tribunal (publicado o borrador) de un registro, para validar y reprogramar. */
export async function getTribunalState(registrationId: number): Promise<{ id: number; status: "DRAFT" | "PUBLISHED" } | null> {
  const [row] = await query<{ id: number; status: "DRAFT" | "PUBLISHED" }>("SELECT id, status FROM tribunals WHERE registration_id = $1", [
    registrationId,
  ]);
  return row ?? null;
}

/** Clases de los docentes activos (para la matriz de disponibilidad). */
export async function listClassBlocks(): Promise<ClassBlock[]> {
  return query<ClassBlock>(
    `SELECT t.name AS teacher, c.weekday::int AS weekday, to_char(c.start_time, 'HH24:MI') AS start,
            to_char(c.end_time, 'HH24:MI') AS "end", c.subject
     FROM teacher_classes c JOIN teachers t ON t.id = c.teacher_id
     WHERE t.is_active
     ORDER BY t.name, c.weekday, c.start_time`,
  );
}

/** Defensas publicadas y borradores (para la matriz y el calendario de secretaría). */
export async function listDefenseBlocks(): Promise<(DefenseBlock & { title: string; career: string })[]> {
  const rows = await query<{
    id: number;
    registration_id: number;
    defense_date: string | null;
    defense_time: string | null;
    place: string | null;
    tutor: string | null;
    president: string | null;
    member_one: string | null;
    member_two: string | null;
    status: "DRAFT" | "PUBLISHED";
    student_name: string;
    title: string;
    career: string;
  }>(
    `SELECT t.id, t.registration_id, to_char(t.defense_date, 'YYYY-MM-DD') AS defense_date,
            to_char(t.defense_time, 'HH24:MI') AS defense_time, t.place, t.tutor, t.president, t.member_one, t.member_two,
            t.status, r.title, c.name AS career,
            (SELECT string_agg(mu.name || ' ' || mu.lastname, ' y ' ORDER BY m.role, m.id)
             FROM pat_members m JOIN students ms ON ms.id = m.student_id JOIN users mu ON mu.id = ms.user_id
             WHERE m.registration_id = r.id AND m.status = 'ACCEPTED') AS student_name
     FROM tribunals t
     JOIN pat_registrations r ON r.id = t.registration_id
     JOIN students s ON s.id = r.student_id
     JOIN careers c ON c.id = s.career_id
     ORDER BY t.defense_date NULLS LAST, t.defense_time`,
  );
  return rows.map((row) => ({
    id: row.id,
    registrationId: row.registration_id,
    date: row.defense_date,
    time: row.defense_time,
    place: row.place,
    people: [row.tutor, row.president, row.member_one, row.member_two],
    status: row.status,
    student: row.student_name ?? "",
    title: row.title,
    career: row.career,
  }));
}

/** Defensas de quien tiene este enlace de calendario: un estudiante (por su usuario) o un docente. */
export async function tribunalsForCalendarToken(
  token: string,
): Promise<{ owner: string; rows: TribunalRow[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  const [student] = await query<{ student_id: number; owner: string }>(
    `SELECT s.id AS student_id, u.name || ' ' || u.lastname AS owner
     FROM users u JOIN students s ON s.user_id = u.id WHERE u.calendar_token = $1 AND u.is_active`,
    [token],
  );
  if (student) {
    const row = await getTribunalByStudent(student.student_id);
    return { owner: student.owner, rows: row ? [row] : [] };
  }
  const [teacher] = await query<{ name: string }>("SELECT name FROM teachers WHERE calendar_token = $1 AND is_active", [token]);
  if (!teacher) return null;
  const rows = await query<TribunalRow>(
    `${tribunalSelect}
     WHERE ${published} AND LOWER($1) IN (LOWER(t.tutor), LOWER(t.president), LOWER(t.member_one), LOWER(t.member_two))
     ORDER BY t.defense_date, t.defense_time`,
    [teacher.name],
  );
  return { owner: teacher.name, rows };
}

/** Enlace privado de calendario del usuario. */
export async function calendarTokenForUser(userId: number): Promise<string | null> {
  const [row] = await query<{ calendar_token: string }>("SELECT calendar_token FROM users WHERE id = $1", [userId]);
  return row?.calendar_token ?? null;
}
