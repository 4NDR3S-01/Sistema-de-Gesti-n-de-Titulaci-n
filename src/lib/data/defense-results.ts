import "server-only";
import type { PoolClient } from "pg";
import { query, withTransaction } from "@/lib/db";
import { DEFAULT_GRADING, MAX_GRADE, type DefenseOutcome, type GradingRules } from "@/lib/defense-grading";
import type { TribunalRow } from "@/lib/data/tribunals";

const RULES_KEY = "grading.rules";

/** Reglas de la nota (Administración puede cambiarlas; sin cambios, las propuestas por defecto). */
export async function getGradingRules(): Promise<GradingRules> {
  const [row] = await query<{ value: Partial<GradingRules> }>("SELECT value FROM app_settings WHERE key = $1", [RULES_KEY]);
  return { ...DEFAULT_GRADING, ...(row?.value ?? {}) };
}

export async function saveGradingRules(rules: GradingRules, userId: number): Promise<void> {
  await query(
    `INSERT INTO app_settings (key, value, updated_by) VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP`,
    [RULES_KEY, JSON.stringify(rules), userId],
  );
}

export type ResultRow = {
  id: number;
  registration_id: number;
  student_id: number;
  attempt: number;
  outcome: DefenseOutcome;
  written_grade: number | null;
  oral_president: number | null;
  oral_member_one: number | null;
  oral_member_two: number | null;
  oral_grade: number | null;
  final_grade: number | null;
  written_weight: number;
  pass_grade: number;
  defense_date: string;
  defense_time: string;
  place: string | null;
  tutor: string | null;
  president: string | null;
  member_one: string | null;
  member_two: string | null;
  observations: string | null;
  acta_number: string | null;
  recorded_at: string;
};

// NUMERIC llega como texto desde pg: se pasa a número aquí.
const resultSelect = `
  SELECT id, registration_id, student_id, attempt, outcome,
         written_grade::float8 AS written_grade, oral_president::float8 AS oral_president,
         oral_member_one::float8 AS oral_member_one, oral_member_two::float8 AS oral_member_two,
         oral_grade::float8 AS oral_grade, final_grade::float8 AS final_grade,
         written_weight, pass_grade::float8 AS pass_grade,
         to_char(defense_date, 'YYYY-MM-DD') AS defense_date, to_char(defense_time, 'HH24:MI') AS defense_time,
         place, tutor, president, member_one, member_two, observations, acta_number, recorded_at::text AS recorded_at
  FROM defense_results`;

export type ResultMember = { student_id: number; name: string; cedula: string | null; email: string };

/** Integrantes aceptados de un registro, en el orden del formato (autor primero). */
export async function membersOf(registrationId: number): Promise<ResultMember[]> {
  return query<ResultMember>(
    `SELECT m.student_id, u.name || ' ' || u.lastname AS name, s.cedula, u.email
     FROM pat_members m JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.user_id
     WHERE m.registration_id = $1 AND m.status = 'ACCEPTED'
     ORDER BY m.role, m.id`,
    [registrationId],
  );
}

export async function resultsOf(registrationId: number): Promise<ResultRow[]> {
  return query<ResultRow>(`${resultSelect} WHERE registration_id = $1 ORDER BY student_id, attempt`, [registrationId]);
}

export async function resultsOfStudent(studentId: number): Promise<ResultRow[]> {
  return query<ResultRow>(`${resultSelect} WHERE student_id = $1 ORDER BY attempt`, [studentId]);
}

export async function getResult(id: number): Promise<ResultRow | null> {
  const [row] = await query<ResultRow>(`${resultSelect} WHERE id = $1`, [id]);
  return row ?? null;
}

/** Resultados de muchos registros a la vez (para la lista de Resultados). */
export async function resultsOfMany(registrationIds: number[]): Promise<ResultRow[]> {
  if (!registrationIds.length) return [];
  return query<ResultRow>(`${resultSelect} WHERE registration_id = ANY($1::int[]) ORDER BY student_id, attempt`, [registrationIds]);
}

export async function membersOfMany(registrationIds: number[]): Promise<(ResultMember & { registration_id: number })[]> {
  if (!registrationIds.length) return [];
  return query<ResultMember & { registration_id: number }>(
    `SELECT m.registration_id, m.student_id, u.name || ' ' || u.lastname AS name, s.cedula, u.email
     FROM pat_members m JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.user_id
     WHERE m.registration_id = ANY($1::int[]) AND m.status = 'ACCEPTED'
     ORDER BY m.registration_id, m.role, m.id`,
    [registrationIds],
  );
}

export type ResultEntry = {
  studentId: number;
  attempt: number;
  outcome: DefenseOutcome;
  written: number | null;
  orals: [number, number, number] | null;
  oral: number | null;
  final: number | null;
  observations: string | null;
};

async function nextActaNumber(client: PoolClient): Promise<string> {
  const { rows } = await client.query<{ number: string }>(
    `SELECT 'ACTA-' || to_char(now() AT TIME ZONE 'America/Guayaquil', 'YYYY') || '-' || lpad(nextval('acta_number_seq')::text, 4, '0') AS number`,
  );
  return rows[0].number;
}

/**
 * Guarda el resultado de cada integrante para la defensa indicada. Si ya existía (corrección),
 * conserva el número de acta. Devuelve los ids guardados y si alguno era corrección.
 */
export async function saveResults(
  registrationId: number,
  tribunal: TribunalRow,
  entries: ResultEntry[],
  rules: GradingRules,
  actorId: number,
): Promise<{ ids: number[]; corrected: boolean }> {
  return withTransaction(async (client) => {
    const ids: number[] = [];
    let corrected = false;
    for (const entry of entries) {
      const { rows: existing } = await client.query<{ id: number; acta_number: string | null }>(
        "SELECT id, acta_number FROM defense_results WHERE registration_id = $1 AND student_id = $2 AND attempt = $3 FOR UPDATE",
        [registrationId, entry.studentId, entry.attempt],
      );
      const before = existing[0];
      if (before) corrected = true;
      // Desistir no lleva acta; si antes tenía una, se conserva el número para no dejar huecos.
      const acta = before?.acta_number ?? (entry.outcome === "WITHDRAWN" ? null : await nextActaNumber(client));
      const values = [
        registrationId,
        entry.studentId,
        entry.attempt,
        entry.outcome,
        entry.written,
        entry.orals?.[0] ?? null,
        entry.orals?.[1] ?? null,
        entry.orals?.[2] ?? null,
        entry.oral,
        entry.final,
        rules.writtenWeight,
        Math.min(rules.passGrade, MAX_GRADE),
        tribunal.defense_date,
        tribunal.defense_time,
        tribunal.place,
        tribunal.tutor,
        tribunal.president,
        tribunal.member_one,
        tribunal.member_two,
        entry.observations,
        acta,
        actorId,
      ];
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO defense_results (registration_id, student_id, attempt, outcome, written_grade, oral_president, oral_member_one,
           oral_member_two, oral_grade, final_grade, written_weight, pass_grade, defense_date, defense_time, place, tutor, president,
           member_one, member_two, observations, acta_number, recorded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
         ON CONFLICT (registration_id, student_id, attempt) DO UPDATE SET
           outcome = EXCLUDED.outcome, written_grade = EXCLUDED.written_grade, oral_president = EXCLUDED.oral_president,
           oral_member_one = EXCLUDED.oral_member_one, oral_member_two = EXCLUDED.oral_member_two, oral_grade = EXCLUDED.oral_grade,
           final_grade = EXCLUDED.final_grade, written_weight = EXCLUDED.written_weight, pass_grade = EXCLUDED.pass_grade,
           observations = EXCLUDED.observations, acta_number = EXCLUDED.acta_number, recorded_by = EXCLUDED.recorded_by
         RETURNING id`,
        values,
      );
      ids.push(rows[0].id);
    }
    return { ids, corrected };
  });
}

/** Defensas publicadas cuya fecha ya llegó (hoy o antes): las que pueden tener resultado. */
export async function pastDefenseRegistrations(today: string): Promise<number[]> {
  const rows = await query<{ registration_id: number }>(
    "SELECT registration_id FROM tribunals WHERE status = 'PUBLISHED' AND defense_date <= $1 ORDER BY defense_date DESC, defense_time DESC",
    [today],
  );
  return rows.map((row) => row.registration_id);
}

/** Datos del estudiante y del trabajo que van en el acta. */
export type ActaContext = {
  student: string;
  cedula: string | null;
  career: string;
  faculty: string;
  title: string;
  option: string;
  modality: string | null;
  partners: string[];
};

export async function actaContext(registrationId: number, studentId: number): Promise<ActaContext | null> {
  const [row] = await query<Omit<ActaContext, "partners">>(
    `SELECT u.name || ' ' || u.lastname AS student, s.cedula, c.name AS career, f.name AS faculty, r.title,
            r.approval_option AS option, COALESCE(r.modality, r.legacy_modality) AS modality
     FROM pat_registrations r
     JOIN students s ON s.id = $2
     JOIN users u ON u.id = s.user_id
     JOIN careers c ON c.id = s.career_id
     JOIN faculties f ON f.id = c.faculty_id
     WHERE r.id = $1`,
    [registrationId, studentId],
  );
  if (!row) return null;
  const partners = (await membersOf(registrationId)).filter((member) => member.student_id !== studentId).map((member) => member.name);
  return { ...row, partners };
}
