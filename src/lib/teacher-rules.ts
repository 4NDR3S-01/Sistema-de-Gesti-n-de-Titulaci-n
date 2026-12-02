/** Docente del catálogo (lo gestionan secretaría y administración). */
export type Teacher = { id: number; name: string; title: string | null };

/** Clave para comparar nombres: sin mayúsculas, sin espacios de más. */
export const teacherKey = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");

/** El docente del catálogo con ese nombre (los nombres escritos a mano no se aceptan). */
export function findTeacher<T extends Pick<Teacher, "name">>(catalog: T[], name: string | null | undefined): T | undefined {
  if (!name?.trim()) return undefined;
  const key = teacherKey(name);
  return catalog.find((teacher) => teacherKey(teacher.name) === key);
}
