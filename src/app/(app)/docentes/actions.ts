"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { createTeacher, setTeacherActive, updateTeacher } from "@/lib/data/teachers";
import { pgErrorCode } from "@/lib/db";
import { teacherSchema } from "@/lib/validation";

const PATH = "/docentes";

/** Guarda y vuelve a la página con el resultado; un nombre repetido se informa sin romper nada. */
async function run(operation: () => Promise<void>, ok: string): Promise<never> {
  await requireUser(staffRoles);
  let error: string | undefined;
  try {
    await operation();
  } catch (caught) {
    error = pgErrorCode(caught) === "23505" ? "duplicado" : "desconocido";
    if (error === "desconocido") console.error("Error en docentes", caught);
  }
  revalidatePath(PATH);
  revalidatePath("/tribunales");
  redirect(error ? `${PATH}?error=${error}` : `${PATH}?ok=${ok}`);
}

export async function createTeacherAction(formData: FormData): Promise<void> {
  const parsed = teacherSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${PATH}?error=invalido`);
  await run(() => createTeacher(parsed.data.name, parsed.data.title), "agregado");
}

export async function updateTeacherAction(id: number, formData: FormData): Promise<void> {
  const parsed = teacherSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${PATH}?error=invalido`);
  await run(() => updateTeacher(id, parsed.data.name, parsed.data.title), "actualizado");
}

export async function setTeacherActiveAction(id: number, isActive: boolean): Promise<void> {
  await run(() => setTeacherActive(id, isActive), isActive ? "activado" : "desactivado");
}
