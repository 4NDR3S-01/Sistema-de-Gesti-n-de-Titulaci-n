"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import type { ServiceResult } from "@/lib/services/result";
import { publish, removeTribunal, reschedule, saveDraft } from "@/lib/services/tribunals";

// Las reglas viven en lib/services/tribunals.ts: las comparten la web y la app, y avisan por correo.

export type TribunalActionResult = { ok: true } | { ok: false; message: string; fields?: Record<string, string[] | undefined> };

function refresh() {
  revalidatePath("/tribunales", "layout");
  revalidatePath("/panel");
  revalidatePath("/aprobacion-pat-2", "layout");
}

async function run(task: () => Promise<ServiceResult<unknown>>): Promise<TribunalActionResult> {
  try {
    const result = await task();
    if (!result.ok) {
      return { ok: false, message: result.fields ? "Revisa los datos marcados." : result.message, fields: result.fields };
    }
  } catch (error) {
    console.error("Error al guardar el tribunal", error);
    return { ok: false, message: "No se pudo guardar. Inténtalo de nuevo." };
  }
  refresh();
  return { ok: true };
}

/** Guarda lo que haya como borrador (el estudiante no lo ve). */
export async function saveDraftAction(input: Record<string, string>): Promise<TribunalActionResult> {
  const user = await requireUser(staffRoles);
  return run(() => saveDraft(user, input));
}

/** Publica la convocatoria y avisa al estudiante. */
export async function publishAction(input: Record<string, string>): Promise<TribunalActionResult> {
  const user = await requireUser(staffRoles);
  return run(() => publish(user, input));
}

/** Reprograma una convocatoria publicada y avisa al estudiante. */
export async function rescheduleAction(registrationId: number, input: Record<string, string>): Promise<TribunalActionResult> {
  const user = await requireUser(staffRoles);
  return run(() => reschedule(user, registrationId, input));
}

/** Anula la convocatoria (avisa al estudiante) o descarta el borrador. */
export async function deleteTribunalAction(id: number, back: string): Promise<void> {
  const user = await requireUser(staffRoles);
  const result = await removeTribunal(user, id);
  refresh();
  const target = back.startsWith("/tribunales") ? back : "/tribunales";
  const flash = result.ok
    ? `ok=${result.data.wasPublished ? "anulado" : "descartado"}`
    : `error=${result.code === "past" ? "ya-paso" : "ya-no-existe"}`;
  redirect(`${target}${target.includes("?") ? "&" : "?"}${flash}`);
}
