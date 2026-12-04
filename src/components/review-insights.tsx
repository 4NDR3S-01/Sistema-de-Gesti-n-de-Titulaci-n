import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX, Copy, History } from "lucide-react";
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

/** Otros registros con un título muy parecido (posible tema repetido). */
export function SimilarTopics({ items }: { items: ReviewInsights["similar"] }) {
  if (!items.length) return null;
  return (
    <div className="similar-topics" role="status">
      <p>
        <Copy aria-hidden="true" /> <strong>{items.length === 1 ? "Hay un tema parecido" : `Hay ${items.length} temas parecidos`}</strong>
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/aprobacion-pat-2/${item.id}`} target="_blank">
              {item.title}
            </Link>
            <small>
              {item.members ? `${item.members}. ` : ""}
              {item.statusLabel}
            </small>
          </li>
        ))}
      </ul>
    </div>
  );
}
