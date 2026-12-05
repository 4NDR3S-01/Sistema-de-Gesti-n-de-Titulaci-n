"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/current-user";
import {
  addAbsence,
  addClosedDay,
  clearDemoClasses,
  createTeacher,
  deleteAbsence,
  deleteClass,
  deleteClosedDay,
  deleteTeacher,
  saveClass,
  setTeacherActive,
  updateTeacher,
} from "@/lib/data/teachers";
import { pgErrorCode } from "@/lib/db";
import { formResult, type FormState } from "@/lib/form-state";
import { absenceSchema, closedDaySchema, teacherEmailSchema, teacherSchema } from "@/lib/validation";

const PATH = "/docentes";

/** Vuelve a la página con el docente que estaba abierto (o a la vista indicada). */
const target = (where: { docente?: number; vista?: string }, flash: string) => {
  const params = new URLSearchParams();
  if (where.docente) params.set("docente", String(where.docente));
  if (where.vista) params.set("vista", where.vista);
  return `${PATH}?${params.toString()}${params.size ? "&" : ""}${flash}`;
};

function refresh() {
  revalidatePath(PATH);
  revalidatePath("/tribunales", "layout");
}

/** Guarda y vuelve con el resultado; un nombre o día repetido se informa sin romper nada. */
async function run(operation: () => Promise<unknown>, ok: string, where: { docente?: number; vista?: string } = {}): Promise<never> {
  await requireUser(["ADMIN"]);
  let error: string | undefined;
  try {
    await operation();
  } catch (caught) {
    error = pgErrorCode(caught) === "23505" ? "duplicado" : "desconocido";
    if (error === "desconocido") console.error("Error en docentes", caught);
  }
  refresh();
  redirect(target(where, error ? `error=${error}` : `ok=${ok}`));
}

/** Datos del docente desde su ventana: los errores vuelven al formulario sin cerrarla. */
function teacherData(formData: FormData) {
  const parsed = teacherSchema.safeParse(Object.fromEntries(formData));
  const email = teacherEmailSchema.safeParse(formData.get("email"));
  const errors: Record<string, string[] | undefined> = {
    ...(parsed.success ? {} : parsed.error.flatten().fieldErrors),
    ...(email.success ? {} : { email: email.error.flatten().formErrors }),
  };
  const values = Object.fromEntries([...formData.entries()].map(([key, value]) => [key, String(value)]));
  if (!parsed.success || !email.success) return { errors, values } as const;
  return { data: { ...parsed.data, email: email.data ?? null } } as const;
}

export async function createTeacherAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const result = teacherData(formData);
  if (!result.data) return formResult({ status: "error", message: "Revisa los campos marcados.", ...result });
  let id: number;
  try {
    id = await createTeacher(result.data.name, result.data.title, result.data.email);
  } catch (caught) {
    if (pgErrorCode(caught) !== "23505") throw caught;
    return formResult({
      status: "error",
      message: "Revisa los campos marcados.",
      errors: { name: ["Ya existe un docente con ese nombre."] },
      values: result.values,
    });
  }
  refresh();
  return formResult({
    status: "success",
    message: "Docente agregado. Ahora carga su horario tocando las horas en la rejilla.",
    redirectTo: `${PATH}?docente=${id}`,
  });
}

export async function updateTeacherAction(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const result = teacherData(formData);
  if (!result.data) return formResult({ status: "error", message: "Revisa los campos marcados.", ...result });
  try {
    await updateTeacher(id, result.data.name, result.data.title, result.data.email);
  } catch (caught) {
    if (pgErrorCode(caught) !== "23505") throw caught;
    return formResult({
      status: "error",
      message: "Revisa los campos marcados.",
      errors: { name: ["Ya existe otro docente con ese nombre."] },
      values: result.values,
    });
  }
  refresh();
  return formResult({ status: "success", message: "Datos del docente actualizados." });
}

export async function setTeacherActiveAction(id: number, isActive: boolean): Promise<void> {
  await run(() => setTeacherActive(id, isActive), isActive ? "activado" : "desactivado", { docente: id });
}

/** Agrega o cambia una clase del horario (desde la ventana de la rejilla). */
export async function saveClassAction(teacherId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const id = Number(formData.get("id")) || undefined;
  const result = await saveClass(teacherId, {
    id,
    weekday: Number(formData.get("weekday")),
    start: String(formData.get("start") ?? ""),
    end: String(formData.get("end") ?? ""),
    subject: String(formData.get("subject") ?? ""),
  });
  if (!result.ok) {
    const values = Object.fromEntries([...formData.entries()].map(([key, value]) => [key, String(value)]));
    return result.field === "form"
      ? formResult({ status: "error", message: result.message, values })
      : formResult({ status: "error", message: "Revisa los campos marcados.", errors: { [result.field]: [result.message] }, values });
  }
  refresh();
  return formResult({ status: "success", message: id ? "Clase actualizada." : "Clase agregada al horario." });
}

export async function deleteClassAction(teacherId: number, classId: number): Promise<void> {
  await run(() => deleteClass(teacherId, classId), "clase-quitada", { docente: teacherId });
}

export async function clearDemoClassesAction(teacherId: number): Promise<void> {
  await run(() => clearDemoClasses(teacherId), "ejemplo-quitado", { docente: teacherId });
}

export async function addAbsenceAction(formData: FormData): Promise<void> {
  const parsed = absenceSchema.safeParse(Object.fromEntries(formData));
  const docente = Number(formData.get("teacherId")) || undefined;
  if (!parsed.success) redirect(target({ docente }, "error=permiso"));
  await run(() => addAbsence(parsed.data.teacherId, parsed.data.from, parsed.data.to, parsed.data.reason), "permiso", { docente });
}

export async function deleteAbsenceAction(id: number, teacherId?: number): Promise<void> {
  await run(() => deleteAbsence(id), "permiso-quitado", { docente: teacherId });
}

export async function addClosedDayAction(formData: FormData): Promise<void> {
  const parsed = closedDaySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(target({ vista: "dias" }, "error=dia"));
  await run(() => addClosedDay(parsed.data.date, parsed.data.label), "dia", { vista: "dias" });
}

export async function deleteClosedDayAction(date: string): Promise<void> {
  await run(() => deleteClosedDay(date), "dia-quitado", { vista: "dias" });
}

/** Elimina el docente; si integra tribunales próximos, avisa en cuáles y no lo borra. */
export async function deleteTeacherAction(id: number): Promise<void> {
  await requireUser(["ADMIN"]);
  const result = await deleteTeacher(id);
  refresh();
  if (!result.ok) redirect(target({ docente: id }, `error=eliminar&detalle=${encodeURIComponent(result.message)}`));
  redirect(target({}, "ok=eliminado"));
}
