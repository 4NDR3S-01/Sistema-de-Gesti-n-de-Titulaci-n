import "server-only";
import { query } from "@/lib/db";
import { DEFAULT_MODEL } from "@/lib/ai-topic-check";
import { maskSecret, open, seal } from "@/lib/secret-box";

type Stored = { enabled: boolean; model: string; apiKey: string | null };
/** Cómo le fue a la IA hoy: se muestra en Administración para saber si está funcionando. */
export type AiStatus = {
  day: string;
  calls: number;
  failures: number;
  lastOkAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
};

export type AiSettings = {
  enabled: boolean;
  model: string;
  /** Clave en claro (solo en el servidor). Si no hay en la base, se usa GROQ_API_KEY. */
  apiKey: string | null;
  keySource: "admin" | "env" | null;
  keyHint: string | null;
};

const SETTINGS = "ai.topics";
const STATUS = "ai.topics.status";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" });

async function read<T>(key: string): Promise<T | null> {
  const [row] = await query<{ value: T }>("SELECT value FROM app_settings WHERE key = $1", [key]);
  return row?.value ?? null;
}

async function write(key: string, value: unknown, userId: number | null) {
  await query(
    `INSERT INTO app_settings (key, value, updated_by) VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP`,
    [key, JSON.stringify(value), userId],
  );
}

export async function getAiSettings(): Promise<AiSettings> {
  const stored = (await read<Stored>(SETTINGS)) ?? { enabled: false, model: DEFAULT_MODEL, apiKey: null };
  const adminKey = stored.apiKey ? open(stored.apiKey) : null;
  const envKey = process.env.GROQ_API_KEY?.trim() || null;
  const apiKey = adminKey ?? envKey;
  return {
    enabled: stored.enabled,
    model: stored.model || DEFAULT_MODEL,
    apiKey,
    keySource: adminKey ? "admin" : envKey ? "env" : null,
    keyHint: apiKey ? maskSecret(apiKey) : null,
  };
}

/** `apiKey`: undefined = no tocarla; null = quitarla; texto = reemplazarla (se guarda cifrada). */
export async function saveAiSettings(input: { enabled: boolean; model: string; apiKey?: string | null }, userId: number): Promise<void> {
  const current = (await read<Stored>(SETTINGS)) ?? { enabled: false, model: DEFAULT_MODEL, apiKey: null };
  await write(
    SETTINGS,
    {
      enabled: input.enabled,
      model: input.model || DEFAULT_MODEL,
      apiKey: input.apiKey === undefined ? current.apiKey : input.apiKey ? seal(input.apiKey) : null,
    } satisfies Stored,
    userId,
  );
}

export async function getAiStatus(): Promise<AiStatus> {
  const status = await read<AiStatus>(STATUS);
  const fresh: AiStatus = { day: today(), calls: 0, failures: 0, lastOkAt: null, lastErrorAt: null, lastError: null };
  if (!status) return fresh;
  // Los contadores son del día; las últimas fechas se conservan.
  return status.day === today()
    ? status
    : { ...fresh, lastOkAt: status.lastOkAt, lastErrorAt: status.lastErrorAt, lastError: status.lastError };
}

export async function recordAiCall(result: { ok: true } | { ok: false; error: string }): Promise<void> {
  const status = await getAiStatus();
  const now = new Date().toISOString();
  await write(
    STATUS,
    result.ok
      ? { ...status, calls: status.calls + 1, lastOkAt: now }
      : { ...status, calls: status.calls + 1, failures: status.failures + 1, lastErrorAt: now, lastError: result.error },
    null,
  );
}

export async function countAiChecks(): Promise<number> {
  const [row] = await query<{ total: number }>("SELECT count(*)::int AS total FROM topic_ai_checks");
  return row?.total ?? 0;
}

/** Al cambiar de modelo o de clave se olvidan las respuestas anteriores. */
export async function clearAiChecks(): Promise<void> {
  await query("DELETE FROM topic_ai_checks");
}
