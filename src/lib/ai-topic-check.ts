/**
 * Segunda opinión de una IA (Groq, compatible con la API de OpenAI) sobre si dos temas persiguen
 * el mismo propósito. Solo se envían títulos y frases de objetivo, nunca datos de los estudiantes.
 * Cualquier fallo devuelve un error y el sistema sigue con su propio algoritmo.
 */
import { purposeText } from "@/lib/topic-similarity";

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
export const DEFAULT_MODEL = "llama-3.3-70b-versatile";
export const AI_TIMEOUT_MS = 6000;
/** Lo que se envía de cada propuesta (las frases de objetivo), para no mandar el texto entero. */
const MAX_PURPOSE_CHARS = 900;

export type AiTopic = { title: string; problem?: string | null };
export type AiVerdict = { samePurpose: boolean; reason: string };
export type AiConfig = { apiKey: string; model: string; baseUrl?: string; fetch?: typeof fetch; timeoutMs?: number };

export class AiError extends Error {
  constructor(
    message: string,
    public code: "auth" | "quota" | "timeout" | "network" | "bad_response" | "model",
  ) {
    super(message);
  }
}

const brief = (topic: AiTopic) => {
  const purpose = purposeText(topic.problem).slice(0, MAX_PURPOSE_CHARS);
  return `Título: ${topic.title}${purpose ? `\nObjetivo: ${purpose}` : ""}`;
};

export function buildMessages(a: AiTopic, b: AiTopic) {
  return [
    {
      role: "system",
      content:
        "Eres revisor de temas de titulación de una universidad ecuatoriana. Decides si dos temas persiguen el MISMO PROPÓSITO " +
        "para la MISMA institución o grupo beneficiario, aunque estén redactados distinto. Mismo propósito: resuelven el mismo " +
        "problema con el mismo fin (p. ej. «videovigilancia IP para las tiendas de Tarqui» y «monitoreo con cámaras en los negocios " +
        "de barrio de Tarqui»). NO es mismo propósito si el beneficiario es otro, o si en la misma institución resuelven problemas " +
        'distintos. Responde solo JSON: {"mismoProposito": true|false, "motivo": "una oración en español, máximo 25 palabras"}.',
    },
    { role: "user", content: `TEMA A\n${brief(a)}\n\nTEMA B\n${brief(b)}` },
  ];
}

/** Lee la respuesta del modelo; acepta JSON rodeado de texto. */
export function parseVerdict(text: string): AiVerdict {
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new AiError("La IA no respondió en el formato esperado.", "bad_response");
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    throw new AiError("La IA no respondió en el formato esperado.", "bad_response");
  }
  const same = data.mismoProposito ?? data.mismo_proposito ?? data.samePurpose;
  if (typeof same !== "boolean") throw new AiError("La IA no respondió en el formato esperado.", "bad_response");
  const reason = typeof data.motivo === "string" ? data.motivo.trim().slice(0, 300) : "";
  return { samePurpose: same, reason };
}

async function request(config: AiConfig, path: string, init: RequestInit = {}): Promise<unknown> {
  const doFetch = config.fetch ?? fetch;
  let response: Response;
  try {
    // GROQ_BASE_URL permite usar otro servicio compatible (o uno simulado en pruebas).
    response = await doFetch(`${config.baseUrl ?? process.env.GROQ_BASE_URL ?? GROQ_BASE_URL}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(config.timeoutMs ?? AI_TIMEOUT_MS),
    });
  } catch (error) {
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw timeout
      ? new AiError("La IA tardó demasiado en responder.", "timeout")
      : new AiError("No hay conexión con el servicio de IA.", "network");
  }
  if (response.status === 401 || response.status === 403) throw new AiError("La clave de la IA no es válida o fue revocada.", "auth");
  if (response.status === 429) throw new AiError("Se alcanzó el límite de consultas del plan de la IA.", "quota");
  if (response.status === 404) throw new AiError("El modelo elegido no existe en el servicio de IA.", "model");
  if (!response.ok) throw new AiError(`El servicio de IA respondió con un error (${response.status}).`, "network");
  return response.json().catch(() => {
    throw new AiError("La IA no respondió en el formato esperado.", "bad_response");
  });
}

/** Pregunta a la IA si dos temas tienen el mismo propósito. */
export async function askSamePurpose(config: AiConfig, a: AiTopic, b: AiTopic): Promise<AiVerdict> {
  const data = (await request(config, "/chat/completions", {
    method: "POST",
    body: JSON.stringify({
      model: config.model,
      messages: buildMessages(a, b),
      temperature: 0,
      // Holgado: los modelos que «razonan» gastan parte de la respuesta antes del JSON.
      max_tokens: 600,
      response_format: { type: "json_object" },
    }),
  })) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new AiError("La IA no respondió en el formato esperado.", "bad_response");
  return parseVerdict(text);
}

/** Modelos de texto disponibles con esta clave (para elegir en Administración). */
export async function listModels(config: Omit<AiConfig, "model">): Promise<string[]> {
  const data = (await request({ ...config, model: "" }, "/models")) as { data?: { id?: string }[] };
  return (data.data ?? [])
    .map((item) => item.id ?? "")
    .filter((id) => id && !/whisper|tts|guard|embed|vision|playai|orpheus|compound|distil/i.test(id))
    .sort();
}

/**
 * Groq retira y agrega modelos seguido: si el elegido ya no está, se toma el mejor disponible
 * para comparar textos en español (primero los grandes de instrucciones, al final los pequeños).
 */
const PREFERRED = [
  /llama.*70b/i,
  /llama-4-maverick/i,
  /kimi-k2/i,
  /llama-4-scout/i,
  /gpt-oss-120b/i,
  /qwen.*32b/i,
  /gpt-oss-20b/i,
  /llama.*8b/i,
];

export function pickModel(available: string[], wanted?: string | null): string | null {
  if (wanted && available.includes(wanted)) return wanted;
  for (const pattern of PREFERRED) {
    const match = available.find((id) => pattern.test(id));
    if (match) return match;
  }
  return available[0] ?? null;
}
