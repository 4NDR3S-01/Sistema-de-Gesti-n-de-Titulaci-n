import "server-only";
import { query } from "@/lib/db";
import type { Teacher } from "@/lib/teacher-rules";

export type TeacherRow = Teacher & { is_active: boolean };

export async function listTeachers(options: { onlyActive?: boolean } = {}): Promise<TeacherRow[]> {
  return query<TeacherRow>(
    `SELECT id, name, title, is_active FROM teachers ${options.onlyActive ? "WHERE is_active" : ""} ORDER BY is_active DESC, name`,
  );
}

/** Falla con 23505 si ya existe un docente con ese nombre. */
export async function createTeacher(name: string, title: string | null): Promise<void> {
  await query("INSERT INTO teachers (name, title) VALUES ($1, $2)", [name, title]);
}

export async function updateTeacher(id: number, name: string, title: string | null): Promise<void> {
  await query("UPDATE teachers SET name = $1, title = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3", [name, title, id]);
}

export async function setTeacherActive(id: number, isActive: boolean): Promise<void> {
  await query("UPDATE teachers SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", [isActive, id]);
}
