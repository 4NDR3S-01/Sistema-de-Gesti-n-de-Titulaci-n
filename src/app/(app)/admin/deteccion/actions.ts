"use server";

import { revalidatePath } from "next/cache";
import { AiError, askSamePurpose, DEFAULT_MODEL, listModels, pickModel } from "@/lib/ai-topic-check";
import { requireUser } from "@/lib/current-user";
import { clearAiChecks, getAiSettings, recordAiCall, saveAiSettings } from "@/lib/data/ai-settings";
import { formResult, type FormState } from "@/lib/form-state";

const MODEL = /^[\w./:-]{2,120}$/;

/** Guarda si la IA está activa, el modelo y (si se escribió) una clave nueva. */
export async function saveAiSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireUser(["ADMIN"]);
  const enabled = formData.get("enabled") === "on";
  const model = String(formData.get("model") ?? "").trim() || DEFAULT_MODEL;
  const typedKey = String(formData.get("apiKey") ?? "").trim();
  const removeKey = formData.get("intent") === "remove-key";
  const values = { model, enabled: enabled ? "on" : "" };

  if (!MODEL.test(model))
    return formResult({
      status: "error",
      message: "Revisa el modelo.",
      errors: { model: ["Escribe el nombre del modelo tal como aparece en Groq."] },
      values,
    });
  if (typedKey && !/^\S{20,200}$/.test(typedKey))
    return formResult({
      status: "error",
      message: "Revisa la clave.",
      errors: { apiKey: ["La clave no tiene el formato esperado: cópiala completa, sin espacios."] },
      values,
    });

  const current = await getAiSettings();
  const willHaveKey = removeKey ? current.keySource === "env" : Boolean(typedKey || current.apiKey);
  if (enabled && !willHaveKey)
    return formResult({
      status: "error",
      message: "Para activar la IA primero pega la clave de Groq.",
      errors: { apiKey: ["Falta la clave."] },
      values,
    });

  await saveAiSettings({ enabled, model, apiKey: removeKey ? null : typedKey || undefined }, admin.id);
  // Con otro modelo las respuestas guardadas ya no aplican.
  if (model !== current.model) await clearAiChecks();
  revalidatePath("/admin/deteccion");
  return formResult({
    status: "success",
    message: removeKey
      ? "Clave quitada. La detección sigue con el algoritmo propio."
      : enabled
        ? "Guardado. La IA confirmará los temas parecidos; si falla, se usa el algoritmo."
        : "Guardado. La detección usa solo el algoritmo propio.",
    values,
  });
}

export type AiTestResult = { ok: boolean; message: string; models?: string[]; model?: string };

/** Prueba la clave (la escrita o la guardada): lista los modelos y hace una consulta de ejemplo. */
export async function testAiAction(input: { apiKey?: string; model?: string }): Promise<AiTestResult> {
  await requireUser(["ADMIN"]);
  const settings = await getAiSettings();
  const apiKey = input.apiKey?.trim() || settings.apiKey;
  const wanted = input.model?.trim() || settings.model;
  if (!apiKey) return { ok: false, message: "Pega una clave de Groq para probarla." };
  try {
    const models = await listModels({ apiKey });
    // Si el modelo pedido ya no existe en Groq, se prueba con el mejor disponible y se deja elegido.
    const model = models.length ? (pickModel(models, wanted) ?? wanted) : wanted;
    const replaced = model !== wanted;
    const started = Date.now();
    const verdict = await askSamePurpose(
      { apiKey, model },
      { title: "Sistema de videovigilancia IP para las tiendas de barrio de Tarqui" },
      { title: "Monitoreo con cámaras de seguridad en los negocios de barrio de Tarqui" },
    );
    await recordAiCall({ ok: true });
    return {
      ok: true,
      models,
      model,
      message: `${replaced ? `«${wanted}» ya no está en Groq; elegí «${model}». Pulsa Guardar para usarlo. ` : ""}Conexión correcta (${((Date.now() - started) / 1000).toFixed(1)} s). Prueba: ${verdict.samePurpose ? "mismo propósito" : "distinto"}${verdict.reason ? ` — ${verdict.reason.replace(/\.$/, "")}` : ""}.`,
    };
  } catch (error) {
    const message = error instanceof AiError ? error.message : "No se pudo probar la conexión.";
    await recordAiCall({ ok: false, error: message });
    return { ok: false, message };
  }
}
