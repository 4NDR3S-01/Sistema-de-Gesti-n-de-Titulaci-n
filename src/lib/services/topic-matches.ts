import "server-only";
import { createHash } from "node:crypto";
import { AiError, askSamePurpose } from "@/lib/ai-topic-check";
import { query } from "@/lib/db";
import { getAiSettings, recordAiCall } from "@/lib/data/ai-settings";
import { getSyncVersion } from "@/lib/data/sync";
import { patStatusLabel } from "@/lib/labels";
import { buildTopicIndex, matchesFor, type SimilarityLevel, type TopicIndex } from "@/lib/topic-similarity";
import type { PatStatus } from "@/lib/pat-rules";

type TopicRow = { id: number; title: string; problem: string | null; status: PatStatus; members_label: string | null };

export type SimilarTopic = {
  id: number;
  title: string;
  status: PatStatus;
  statusLabel: string;
  members: string;
  level: SimilarityLevel;
  /** 0 a 1. */
  similarity: number;
  reasons: string[];
  sameBeneficiary: boolean;
  /** Quién decidió el nivel: el algoritmo propio o la IA (si está activa y respondió). */
  source: "algorithm" | "ai";
  /** Explicación de la IA, cuando la hubo. */
  aiReason: string | null;
};

/** Cuántos de los temas más parecidos se consultan a la IA (el resto queda con el algoritmo). */
const AI_CANDIDATES = 4;

/** El índice se arma una vez y se reutiliza mientras no cambie nada en la base. */
let cache: { version: string; index: TopicIndex; rows: Map<number, TopicRow> } | null = null;

async function loadIndex(): Promise<NonNullable<typeof cache>> {
  const version = await getSyncVersion();
  if (cache?.version === version) return cache;
  const rows = await query<TopicRow>(
    `SELECT r.id, r.title, r.problem, r.status,
            (SELECT string_agg(u.name || ' ' || u.lastname, ' y ' ORDER BY m.role, u.lastname)
             FROM pat_members m JOIN students ms ON ms.id = m.student_id JOIN users u ON u.id = ms.user_id
             WHERE m.registration_id = r.id AND m.status = 'ACCEPTED') AS members_label
     FROM pat_registrations r
     WHERE r.status <> 'DRAFT' AND COALESCE(r.title, '') <> ''`,
  );
  cache = {
    version,
    index: buildTopicIndex(rows.map((row) => ({ id: row.id, title: row.title, problem: row.problem }))),
    rows: new Map(rows.map((row) => [row.id, row])),
  };
  return cache;
}

/**
 * Temas enviados que se parecen a este: «same» = el mismo propósito para la misma institución
 * (aunque se redacte distinto); «similar» = conviene mirarlo.
 */
export async function similarTopicsOf(registrationId: number, limit = 5): Promise<SimilarTopic[]> {
  const { index, rows } = await loadIndex();
  const local: SimilarTopic[] = matchesFor(index, registrationId, limit).flatMap((match) => {
    const row = rows.get(match.id);
    if (!row) return [];
    return [
      {
        id: row.id,
        title: row.title,
        status: row.status,
        statusLabel: patStatusLabel(row.status),
        members: row.members_label ?? "",
        level: match.level,
        similarity: match.score,
        reasons: match.reasons,
        sameBeneficiary: match.sameBeneficiary,
        source: "algorithm" as const,
        aiReason: null,
      },
    ];
  });
  const me = rows.get(registrationId);
  if (!me || !local.length) return local;
  try {
    return await withAi(me, local, rows);
  } catch {
    // Cualquier problema con la IA (o sus ajustes) deja el resultado del algoritmo.
    return local;
  }
}

const fingerprint = (a: TopicRow, b: TopicRow, model: string) =>
  createHash("sha256")
    .update([model, a.title, a.problem ?? "", b.title, b.problem ?? ""].join("\u0000"))
    .digest("hex");

/**
 * Segunda opinión de la IA sobre los temas más parecidos. Las respuestas se guardan por par y solo
 * se vuelve a preguntar si alguno de los dos temas cambia. Si la IA falla, ese par queda como lo
 * dejó el algoritmo.
 */
async function withAi(me: TopicRow, local: SimilarTopic[], rows: Map<number, TopicRow>): Promise<SimilarTopic[]> {
  const settings = await getAiSettings();
  if (!settings.enabled || !settings.apiKey) return local;
  const config = { apiKey: settings.apiKey, model: settings.model };
  const candidates = local.slice(0, AI_CANDIDATES);
  const pairs = candidates.map((item) => {
    const other = rows.get(item.id)!;
    const [a, b] = me.id < other.id ? [me, other] : [other, me];
    return { item, a, b, print: fingerprint(a, b, settings.model) };
  });
  const cached = await query<{
    registration_a: number;
    registration_b: number;
    fingerprint: string;
    same_purpose: boolean;
    reason: string | null;
  }>(
    `SELECT registration_a, registration_b, fingerprint, same_purpose, reason FROM topic_ai_checks
     WHERE (registration_a, registration_b) IN (SELECT * FROM unnest($1::int[], $2::int[]))`,
    [pairs.map((pair) => pair.a.id), pairs.map((pair) => pair.b.id)],
  );
  const known = new Map(cached.map((row) => [`${row.registration_a}-${row.registration_b}`, row]));

  const verdicts = await Promise.all(
    pairs.map(async (pair) => {
      const hit = known.get(`${pair.a.id}-${pair.b.id}`);
      if (hit && hit.fingerprint === pair.print) return { pair, samePurpose: hit.same_purpose, reason: hit.reason ?? "", fresh: false };
      try {
        const verdict = await askSamePurpose(config, pair.a, pair.b);
        await query(
          `INSERT INTO topic_ai_checks (registration_a, registration_b, fingerprint, same_purpose, reason, model)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (registration_a, registration_b) DO UPDATE
           SET fingerprint = EXCLUDED.fingerprint, same_purpose = EXCLUDED.same_purpose, reason = EXCLUDED.reason,
               model = EXCLUDED.model, created_at = CURRENT_TIMESTAMP`,
          [pair.a.id, pair.b.id, pair.print, verdict.samePurpose, verdict.reason, settings.model],
        );
        return { pair, ...verdict, fresh: true };
      } catch (error) {
        return { pair, error: error instanceof AiError ? error.message : "Error inesperado al consultar la IA.", fresh: true };
      }
    }),
  );

  // Un solo registro por revisión: cuántas consultas nuevas hubo y si alguna falló.
  const fresh = verdicts.filter((verdict) => verdict.fresh);
  const failed = fresh.find((verdict) => "error" in verdict);
  if (fresh.length) await recordAiCall(failed && "error" in failed ? { ok: false, error: failed.error! } : { ok: true });

  const byId = new Map(verdicts.filter((verdict) => !("error" in verdict)).map((verdict) => [verdict.pair.item.id, verdict]));
  return local
    .map((item) => {
      const verdict = byId.get(item.id);
      if (!verdict || !("samePurpose" in verdict)) return item;
      const level: SimilarityLevel = verdict.samePurpose ? "same" : "similar";
      return { ...item, level, source: "ai" as const, aiReason: verdict.reason || null };
    })
    .sort((x, y) => (x.level === y.level ? y.similarity - x.similarity : x.level === "same" ? -1 : 1));
}

/** Temas ya aprobados con el mismo propósito: aprobar otro igual pide una justificación. */
export async function approvedConflictsOf(registrationId: number): Promise<SimilarTopic[]> {
  return (await similarTopicsOf(registrationId, 10)).filter((topic) => topic.level === "same" && topic.status === "APPROVED");
}
