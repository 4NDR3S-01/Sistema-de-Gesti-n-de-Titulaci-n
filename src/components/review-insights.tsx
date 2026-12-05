import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX, Copy, CopyX, History, Sparkles } from "lucide-react";
import { shortDateTime } from "@/lib/labels";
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

/** Ya hay un tema aprobado con el mismo propósito: va arriba, antes que todo lo demás. */
export function SamePurposeBanner({ items }: { items: Similar[] }) {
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
        <ul>
          {same.map((item) => (
            <SimilarItem key={item.id} item={item} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function SimilarItem({ item }: { item: Similar }) {
  return (
    <li>
      <Link href={`/aprobacion-pat-2/${item.id}`} target="_blank">
        {item.title}
      </Link>
      <small>
        {item.members ? `${item.members} · ` : ""}
        {item.statusLabel} · {Math.round(item.similarity * 100)} % de coincidencia
      </small>
      {item.source === "ai" ? (
        <span className="ai-verdict">
          <Sparkles aria-hidden="true" /> {item.level === "same" ? "Confirmado por IA" : "La IA lo descarta"}
          {item.aiReason ? `: ${item.aiReason}` : ""}
        </span>
      ) : null}
      {item.reasons.length ? (
        <span className="similar-reasons" aria-label="Coinciden en">
          {item.reasons.map((reason) => (
            <span key={reason}>{reason}</span>
          ))}
        </span>
      ) : null}
    </li>
  );
}

/** Temas parecidos (mismo trabajo en otra institución, por ejemplo): solo para tenerlos a la vista. */
export function SimilarTopics({ items }: { items: Similar[] }) {
  const similar = items.filter((item) => item.level === "similar");
  if (!similar.length) return null;
  return (
    <section className="panel-card" aria-labelledby="similar-title">
      <header className="panel-card-head">
        <div>
          <h2 id="similar-title">
            <Copy aria-hidden="true" /> {similar.length === 1 ? "Un tema parecido" : `${similar.length} temas parecidos`}
          </h2>
          <p>Se parecen en lo que hacen, pero son para otra institución. No impiden aprobar.</p>
        </div>
      </header>
      <ul className="similar-list">
        {similar.map((item) => (
          <SimilarItem key={item.id} item={item} />
        ))}
      </ul>
    </section>
  );
}
