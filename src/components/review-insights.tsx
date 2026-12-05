import Link from "next/link";
import {
  CircleAlert,
  CircleCheck,
  CircleX,
  CopyX,
  ExternalLink,
  Eye,
  History,
  Info,
  OctagonAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { sharedWords, similarityTier, TIER_LABELS, worstTier, type SimilarityTier } from "@/lib/topic-similarity";
import { patStatusTone, shortDateTime } from "@/lib/labels";
import type { CheckItem, Resubmission } from "@/lib/review-rules";
import type { ReviewInsights } from "@/lib/services/review";

const checkIcons = { ok: CircleCheck, warning: CircleAlert, error: CircleX } as const;

/** Lo que secretaría comprobaría a mano, ya comprobado por el sistema. */
export function ReviewChecklist({ items }: { items: CheckItem[] }) {
  return (
    <ul className="review-checklist" aria-label="Verificación automática">
      {items.map((item) => {
        const Icon = checkIcons[item.state];
        return (
          <li key={item.key} className={`is-${item.state}`}>
            <Icon aria-hidden="true" />
            <span>
              <strong>{item.label}</strong>
              {item.detail ? <small>{item.detail}</small> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** El registro vuelve después de una devolución: qué se pidió y qué hicieron. */
export function ResubmissionNotice({ data }: { data: Resubmission }) {
  return (
    <section className="resubmission" aria-labelledby="resubmission-title">
      <History aria-hidden="true" />
      <div>
        <h2 id="resubmission-title">Reenviado después de una devolución</h2>
        <p className="text-muted">Lo devolviste el {shortDateTime(new Date(data.returnedAt))} con estas observaciones:</p>
        {data.observations ? <p className="observations">{data.observations}</p> : null}
        <p className="resubmission-changes">
          <strong>Qué cambió desde entonces: </strong>
          {data.changes.length ? data.changes.join("; ") : "no hicieron cambios, solo lo volvieron a enviar."}
        </p>
      </div>
    </section>
  );
}

type Similar = ReviewInsights["similar"][number];

const TIER_ICONS: Record<SimilarityTier, typeof TriangleAlert> = {
  conflict: OctagonAlert,
  attention: TriangleAlert,
  review: Eye,
  reference: Info,
};

const tierOf = (item: Similar) => similarityTier(item.level, item.similarity);

function TierBadge({ tier }: { tier: SimilarityTier }) {
  const Icon = TIER_ICONS[tier];
  return (
    <span className={`tier-badge is-${tier}`}>
      <Icon aria-hidden="true" /> {TIER_LABELS[tier]}
    </span>
  );
}

/** Título con las palabras que comparte con el otro resaltadas. */
function Highlighted({ text, other }: { text: string; other: string }) {
  return <>{sharedWords(text, other).map((piece, index) => (piece.shared ? <mark key={index}>{piece.text}</mark> : piece.text))}</>;
}

/** Ya hay un tema aprobado con el mismo propósito: va arriba, antes que todo lo demás. */
export function SamePurposeBanner({ items, title }: { items: Similar[]; title: string }) {
  const same = items.filter((item) => item.level === "same");
  if (!same.length) return null;
  const approved = same.filter((item) => item.status === "APPROVED");
  return (
    <section className="same-purpose" role="alert" aria-labelledby="same-purpose-title">
      <CopyX aria-hidden="true" />
      <div>
        <h2 id="same-purpose-title">
          {approved.length
            ? same.length === 1
              ? "Ya hay un tema aprobado con el mismo propósito"
              : `${same.length} temas tienen el mismo propósito, ${approved.length} ya aprobado${approved.length === 1 ? "" : "s"}`
            : same.length === 1
              ? "Otro tema en revisión tiene el mismo propósito"
              : `${same.length} temas en revisión tienen el mismo propósito`}
        </h2>
        <p>
          Están redactados distinto, pero hacen lo mismo para la misma institución. Aprobar los dos crea un conflicto:
          {approved.length ? " lo normal es devolver este para que lo replanteen." : " decide cuál sigue y devuelve el otro."}
        </p>
        <ul className="similar-rows">
          {same.map((item) => (
            <SimilarItem key={item.id} item={item} title={title} />
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Un tema parecido, en pocas líneas: coincidencia, nivel, estado, en qué coinciden y comparación de títulos. */
function SimilarItem({ item, title }: { item: Similar; title: string }) {
  const tier = tierOf(item);
  const percent = Math.round(item.similarity * 100);
  return (
    <li className={`similar-row is-${tier}`}>
      <div className="similar-score" aria-label={`${percent} % de coincidencia`}>
        <strong>{percent}%</strong>
        <span className="similar-meter" aria-hidden="true">
          <span style={{ width: `${percent}%` }} />
        </span>
      </div>
      <div className="similar-body">
        <div className="similar-top">
          <TierBadge tier={tier} />
          <Badge tone={patStatusTone(item.status)}>{item.statusLabel}</Badge>
          {item.members ? <small className="text-muted">{item.members}</small> : null}
        </div>
        <Link className="similar-title" href={`/aprobacion-pat-2/${item.id}`} target="_blank">
          {item.title} <ExternalLink aria-hidden="true" />
        </Link>
        {item.source === "ai" ? (
          <span className="ai-verdict">
            <Sparkles aria-hidden="true" /> <strong>{item.level === "same" ? "Confirmado por IA" : "La IA lo descarta"}</strong>
            {item.aiReason ? ` ${item.aiReason}` : ""}
          </span>
        ) : null}
        <details className="similar-compare">
          <summary>
            {item.reasons.length ? <span>Coinciden en: {item.reasons.join(", ")}</span> : null}
            <span className="similar-compare-toggle">Comparar títulos</span>
          </summary>
          <dl>
            <div>
              <dt>Este tema</dt>
              <dd>
                <Highlighted text={title} other={item.title} />
              </dd>
            </div>
            <div>
              <dt>El otro</dt>
              <dd>
                <Highlighted text={item.title} other={title} />
              </dd>
            </div>
          </dl>
        </details>
      </div>
    </li>
  );
}

/** Se muestran los más parecidos; el resto queda plegado para no alargar la página. */
const VISIBLE = 3;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Temas parecidos (mismo trabajo en otra institución, por ejemplo), ordenados de más a menos parecido. */
export function SimilarTopics({ items, title }: { items: Similar[]; title: string }) {
  const similar = items.filter((item) => item.level === "similar").sort((a, b) => b.similarity - a.similarity);
  if (!similar.length) return null;
  const tiers = similar.map(tierOf);
  const worst = worstTier(tiers) ?? "reference";
  const Icon = TIER_ICONS[worst];
  const count = (tier: SimilarityTier) => tiers.filter((item) => item === tier).length;
  const summary = [
    count("attention") ? plural(count("attention"), "para tomar en cuenta", "para tomar en cuenta") : null,
    count("review") ? plural(count("review"), "para revisar", "para revisar") : null,
    count("reference") ? plural(count("reference"), "de referencia", "de referencia") : null,
  ].filter(Boolean);
  return (
    <section className={`panel-card similar-card is-${worst}`} aria-labelledby="similar-title">
      <header className="panel-card-head">
        <div>
          <h2 id="similar-title">
            <Icon aria-hidden="true" /> {similar.length === 1 ? "Un tema parecido" : `${similar.length} temas parecidos`}
          </h2>
          <p>{summary.join(" · ")}. Hacen algo parecido para otra institución: no impiden aprobar.</p>
        </div>
      </header>
      <ul className="similar-rows similar-list">
        {similar.slice(0, VISIBLE).map((item) => (
          <SimilarItem key={item.id} item={item} title={title} />
        ))}
      </ul>
      {similar.length > VISIBLE ? (
        <details className="similar-more">
          <summary>
            Ver {similar.length - VISIBLE} {similar.length - VISIBLE === 1 ? "tema más" : "temas más"}
          </summary>
          <ul className="similar-rows similar-list">
            {similar.slice(VISIBLE).map((item) => (
              <SimilarItem key={item.id} item={item} title={title} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
