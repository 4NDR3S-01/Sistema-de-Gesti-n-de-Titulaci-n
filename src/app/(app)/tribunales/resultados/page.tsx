import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CircleCheck, ClipboardCheck, ClipboardPen } from "lucide-react";
import { TribunalTabs } from "@/components/tribunals/tribunal-tabs";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { OUTCOME_LABELS, outcomeTone, type StudentStanding } from "@/lib/defense-grading";
import { dayMonthYear } from "@/lib/labels";
import { getResultsBoard, type ResultsBoardItem, type ResultsState } from "@/lib/services/defense-results";
import { getTribunalBoard } from "@/lib/services/tribunals";

export const metadata: Metadata = { title: "Tribunales: resultados" };

const comma = (value: number) => value.toFixed(2).replace(".", ",");

function MemberStatus({ standing, last }: { standing: StudentStanding; last: ResultsBoardItem["members"][number]["last"] }) {
  if (standing.kind === "PENDING") return <Badge tone="warning">Sin nota</Badge>;
  if (standing.kind === "RETRY")
    return <Badge tone="danger">{last ? OUTCOME_LABELS[last.outcome] : "Reprobado"}: tiene otra defensa</Badge>;
  if (standing.kind === "FAILED_FINAL") return <Badge tone="danger">Reprobado: sin más defensas</Badge>;
  if (standing.kind === "WITHDRAWN") return <Badge tone="neutral">Desistió</Badge>;
  return <Badge tone={outcomeTone("APPROVED")}>Aprobado · {comma(standing.final)}</Badge>;
}

const SECTIONS: { state: ResultsState; title: string; hint: string; icon: typeof ClipboardPen; action: string }[] = [
  // Primero lo urgente y corto: quien reprobó espera su nueva fecha.
  {
    state: "NEEDS_DATE",
    title: "Nueva defensa por programar",
    hint: "Reprobó o no se presentó y todavía tiene otra oportunidad.",
    icon: CalendarClock,
    action: "Programar fecha",
  },
  {
    state: "TO_RECORD",
    title: "Por registrar",
    hint: "La defensa ya fue: registra la nota con la hoja que firmó el tribunal.",
    icon: ClipboardPen,
    action: "Registrar nota",
  },
  {
    state: "DONE",
    title: "Con resultado",
    hint: "Actas emitidas. Puedes abrirlas o corregir una nota.",
    icon: CircleCheck,
    action: "Ver actas",
  },
];

export default async function DefenseResultsPage() {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  await requireUser(staffRoles);
  const [items, board] = await Promise.all([getResultsBoard(), getTribunalBoard()]);
  const toRecord = items.filter((item) => item.state === "TO_RECORD").length;

  return (
    <>
      <PageHeader
        eyebrow="Secretaría"
        title="Tribunales de defensa"
        description="Después de cada defensa, registra la nota de cada integrante. El sistema calcula la nota final, avisa a los estudiantes y genera el acta."
      />
      <TribunalTabs pending={board.candidates.length} results={toRecord} />
      {items.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="Todavía no hay defensas realizadas">
          Cuando llegue la hora de una defensa publicada, aparecerá aquí para registrar su nota.
        </EmptyState>
      ) : (
        <div className="stack" style={{ gap: 24 }}>
          {SECTIONS.map((section) => {
            const list = items.filter((item) => item.state === section.state);
            if (!list.length) return null;
            const Icon = section.icon;
            return (
              <section
                key={section.state}
                className={`panel-card results-section is-${section.state.toLowerCase()}`}
                aria-labelledby={`results-${section.state}`}
              >
                <header className="panel-card-head">
                  <div>
                    <h2 id={`results-${section.state}`}>
                      <Icon aria-hidden="true" /> {section.title} <span className="tab-count tabular">{list.length}</span>
                    </h2>
                    <p>{section.hint}</p>
                  </div>
                </header>
                <ul className="results-list">
                  {list.map((item) => (
                    <li key={item.registrationId}>
                      <div className="results-when tabular">
                        <strong>{dayMonthYear(item.date)}</strong>
                        <small>{item.time}</small>
                      </div>
                      <div className="results-main">
                        <strong>{item.title}</strong>
                        <small>{item.career}</small>
                        <ul className="results-members">
                          {item.members.map((member) => (
                            <li key={member.studentId}>
                              <span>{member.name}</span>
                              <MemberStatus standing={member.standing} last={member.last} />
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Link
                        className={`btn btn-sm ${section.state === "DONE" ? "btn-secondary" : "btn-primary"}`}
                        href={
                          section.state === "NEEDS_DATE"
                            ? `/tribunales/calendario?reprogramar=${item.registrationId}`
                            : `/tribunales/resultados/${item.registrationId}`
                        }
                      >
                        {section.action}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
