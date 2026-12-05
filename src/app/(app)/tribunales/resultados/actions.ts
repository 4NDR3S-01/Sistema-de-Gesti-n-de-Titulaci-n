"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { formResult, type FormState } from "@/lib/form-state";
import { recordResults, updateGradingRules } from "@/lib/services/defense-results";

const valuesOf = (formData: FormData) =>
  Object.fromEntries([...formData.entries()].filter(([, value]) => typeof value === "string")) as Record<string, string>;

/** Guarda (o corrige) el resultado de la defensa de cada integrante. */
export async function recordResultsAction(registrationId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(staffRoles);
  const values = valuesOf(formData);
  const result = await recordResults(user, registrationId, values);
  if (!result.ok) return formResult({ status: "error", message: result.message, errors: result.fields, values });
  revalidatePath("/tribunales/resultados");
  redirect(`/tribunales/resultados/${registrationId}?ok=${result.data.corrected ? "corregido" : "guardado"}`);
}

/** Reglas de la nota (solo administración). */
export async function updateGradingRulesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(["ADMIN"]);
  const values = valuesOf(formData);
  const result = await updateGradingRules(user, values);
  if (!result.ok) return formResult({ status: "error", message: result.message, errors: result.fields, values });
  revalidatePath("/tribunales/resultados");
  return formResult({ status: "success", message: "Reglas guardadas. Se usan desde la próxima nota que se registre." });
}
