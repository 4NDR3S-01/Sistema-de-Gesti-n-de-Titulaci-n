import "server-only";
import { query } from "@/lib/db";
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
};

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
  return matchesFor(index, registrationId, limit).flatMap((match) => {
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
      },
    ];
  });
}

/** Temas ya aprobados con el mismo propósito: aprobar otro igual pide una justificación. */
export async function approvedConflictsOf(registrationId: number): Promise<SimilarTopic[]> {
  return (await similarTopicsOf(registrationId, 10)).filter((topic) => topic.level === "same" && topic.status === "APPROVED");
}
