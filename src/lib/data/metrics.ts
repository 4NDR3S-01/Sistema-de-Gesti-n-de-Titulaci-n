import "server-only";
import { query } from "@/lib/db";

export type AdminMetrics = {
  students: number;
  activeUsers: number;
  inactiveUsers: number;
  secretaries: number;
  admins: number;
  faculties: number;
  careers: number;
  proceduresByStatus: { status: string; total: number }[];
};

export async function getAdminMetrics(): Promise<AdminMetrics> {
  const [[counts], proceduresByStatus] = await Promise.all([
    query<Omit<AdminMetrics, "proceduresByStatus">>(
      `SELECT
         (SELECT COUNT(*)::int FROM students) AS students,
         (SELECT COUNT(*)::int FROM users WHERE is_active) AS "activeUsers",
         (SELECT COUNT(*)::int FROM users WHERE NOT is_active) AS "inactiveUsers",
         (SELECT COUNT(*)::int FROM users u JOIN roles r ON r.id = u.role_id
            WHERE r.name = 'SECRETARY' AND u.is_active) AS secretaries,
         (SELECT COUNT(*)::int FROM users u JOIN roles r ON r.id = u.role_id
            WHERE r.name = 'ADMIN' AND u.is_active) AS admins,
         (SELECT COUNT(*)::int FROM faculties WHERE is_active) AS faculties,
         (SELECT COUNT(*)::int FROM careers WHERE is_active) AS careers`,
    ),
    query<{ status: string; total: number }>(
      `SELECT COALESCE(status, 'SIN_ESTADO') AS status, COUNT(*)::int AS total
       FROM procedures
       GROUP BY status
       ORDER BY total DESC`,
    ),
  ]);
  return { ...counts, proceduresByStatus };
}

/** Estadísticas del panel de administración. */
export type AdminDashboard = {
  students: { total: number; active: number; incomplete: number; noPassword: number };
  teachers: { active: number; inactive: number; noSchedule: number; noTitle: number; noEmail: number };
  staff: { admins: number; secretaries: number; inactive: number };
  pat: { draft: number; pending: number; returned: number; approved: number };
  defenses: { waiting: number; drafts: number; next7: number; thisMonth: number; done: number };
  byCareer: { career: string; students: number; approved: number }[];
  byMonth: { month: string; defenses: number }[];
};

export async function getAdminDashboard(): Promise<AdminDashboard> {
  const today = "(now() AT TIME ZONE 'America/Guayaquil')::date";
  const [[row], byCareer, byMonth] = await Promise.all([
    query<Record<string, number>>(
      `SELECT
         (SELECT count(*)::int FROM students) AS s_total,
         (SELECT count(*)::int FROM students s JOIN users u ON u.id = s.user_id WHERE u.is_active) AS s_active,
         (SELECT count(*)::int FROM students WHERE sex IS NULL OR personal_email IS NULL OR address IS NULL OR phone IS NULL) AS s_incomplete,
         (SELECT count(*)::int FROM students s JOIN users u ON u.id = s.user_id WHERE u.password_hash NOT LIKE '$2%') AS s_nopass,
         (SELECT count(*)::int FROM teachers WHERE is_active) AS t_active,
         (SELECT count(*)::int FROM teachers WHERE NOT is_active) AS t_inactive,
         (SELECT count(*)::int FROM teachers t WHERE is_active AND NOT EXISTS (SELECT 1 FROM teacher_classes c WHERE c.teacher_id = t.id)) AS t_nosched,
         (SELECT count(*)::int FROM teachers WHERE is_active AND (title IS NULL OR title = '')) AS t_notitle,
         (SELECT count(*)::int FROM teachers WHERE is_active AND email IS NULL) AS t_noemail,
         (SELECT count(*)::int FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'ADMIN' AND u.is_active) AS admins,
         (SELECT count(*)::int FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'SECRETARY' AND u.is_active) AS secretaries,
         (SELECT count(*)::int FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name IN ('ADMIN', 'SECRETARY') AND NOT u.is_active) AS staff_inactive,
         (SELECT count(*)::int FROM pat_registrations WHERE status = 'DRAFT') AS p_draft,
         (SELECT count(*)::int FROM pat_registrations WHERE status = 'PENDING') AS p_pending,
         (SELECT count(*)::int FROM pat_registrations WHERE status = 'RETURNED') AS p_returned,
         (SELECT count(*)::int FROM pat_registrations WHERE status = 'APPROVED') AS p_approved,
         (SELECT count(*)::int FROM pat_registrations r WHERE status = 'APPROVED'
            AND NOT EXISTS (SELECT 1 FROM tribunals t WHERE t.registration_id = r.id AND t.status = 'PUBLISHED')) AS d_waiting,
         (SELECT count(*)::int FROM tribunals WHERE status = 'DRAFT') AS d_drafts,
         (SELECT count(*)::int FROM tribunals WHERE status = 'PUBLISHED' AND defense_date BETWEEN ${today} AND ${today} + 6) AS d_next7,
         (SELECT count(*)::int FROM tribunals WHERE status = 'PUBLISHED' AND date_trunc('month', defense_date) = date_trunc('month', ${today})) AS d_month,
         (SELECT count(*)::int FROM tribunals WHERE status = 'PUBLISHED' AND defense_date < ${today}) AS d_done`,
    ),
    query<{ career: string; students: number; approved: number }>(
      `SELECT c.name AS career, count(DISTINCT s.id)::int AS students,
              count(DISTINCT r.id) FILTER (WHERE r.status = 'APPROVED')::int AS approved
       FROM careers c LEFT JOIN students s ON s.career_id = c.id LEFT JOIN pat_registrations r ON r.student_id = s.id
       WHERE c.is_active GROUP BY c.name ORDER BY students DESC, c.name`,
    ),
    query<{ month: string; defenses: number }>(
      `SELECT to_char(m, 'YYYY-MM') AS month,
              (SELECT count(*)::int FROM tribunals t WHERE t.status = 'PUBLISHED' AND date_trunc('month', t.defense_date) = m) AS defenses
       FROM generate_series(date_trunc('month', ${today}) - interval '4 months', date_trunc('month', ${today}) + interval '1 month', interval '1 month') AS m
       ORDER BY m`,
    ),
  ]);
  return {
    students: { total: row.s_total, active: row.s_active, incomplete: row.s_incomplete, noPassword: row.s_nopass },
    teachers: { active: row.t_active, inactive: row.t_inactive, noSchedule: row.t_nosched, noTitle: row.t_notitle, noEmail: row.t_noemail },
    staff: { admins: row.admins, secretaries: row.secretaries, inactive: row.staff_inactive },
    pat: { draft: row.p_draft, pending: row.p_pending, returned: row.p_returned, approved: row.p_approved },
    defenses: { waiting: row.d_waiting, drafts: row.d_drafts, next7: row.d_next7, thisMonth: row.d_month, done: row.d_done },
    byCareer,
    byMonth,
  };
}
