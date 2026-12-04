"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/current-user";
import {
  addAbsence,
  addClosedDay,
  createTeacher,
  deleteAbsence,
  deleteClosedDay,
  setTeacherActive,
  updateTeacher,
} from "@/lib/data/teachers";
import { pgErrorCode } from "@/lib/db";
import { absenceSchema, closedDaySchema, teacherEmailSchema, teacherSchema } from "@/lib/validation";

const PATH = "/docentes";

/** Guarda y vuelve a la página con el resultado; un nombre o día repetido se informa sin romper nada. */
async function run(operation: () => Promise<void>, ok: string): Promise<never> {
  await requireUser(["ADMIN"]);
  let error: string | undefined;
  try {
    await operation();
  } catch (caught) {
    error = pgErrorCode(caught) === "23505" ? "duplicado" : "desconocido";
    if (error === "desconocido") console.error("Error en docentes", caught);
  }
  revalidatePath(PATH);
  revalidatePath("/tribunales", "layout");
  redirect(error ? `${PATH}?error=${error}` : `${PATH}?ok=${ok}`);
}

function teacherData(formData: FormData) {
  const parsed = teacherSchema.safeParse(Object.fromEntries(formData));
  const email = teacherEmailSchema.safeParse(formData.get("email"));
  if (!email.success) redirect(`${PATH}?error=correo`);
  if (!parsed.success) redirect(`${PATH}?error=invalido`);
  return { ...parsed.data, email: email.data ?? null };
}

export async function createTeacherAction(formData: FormData): Promise<void> {
  const data = teacherData(formData);
  await run(() => createTeacher(data.name, data.title, data.email), "agregado");
}

export async function updateTeacherAction(id: number, formData: FormData): Promise<void> {
  const data = teacherData(formData);
  await run(() => updateTeacher(id, data.name, data.title, data.email), "actualizado");
}

export async function setTeacherActiveAction(id: number, isActive: boolean): Promise<void> {
  await run(() => setTeacherActive(id, isActive), isActive ? "activado" : "desactivado");
}

export async function addAbsenceAction(formData: FormData): Promise<void> {
  const parsed = absenceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${PATH}?error=permiso`);
  await run(() => addAbsence(parsed.data.teacherId, parsed.data.from, parsed.data.to, parsed.data.reason), "permiso");
}

export async function deleteAbsenceAction(id: number): Promise<void> {
  await run(() => deleteAbsence(id), "permiso-quitado");
}

export async function addClosedDayAction(formData: FormData): Promise<void> {
  const parsed = closedDaySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${PATH}?error=dia`);
  await run(() => addClosedDay(parsed.data.date, parsed.data.label), "dia");
}

export async function deleteClosedDayAction(date: string): Promise<void> {
  await run(() => deleteClosedDay(date), "dia-quitado");
}
