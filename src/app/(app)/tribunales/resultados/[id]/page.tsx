import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, FileText, Settings2 } from "lucide-react";
import { recordResultsAction } from "@/app/(app)/tribunales/resultados/actions";
import { DefenseResultForm, type GradeMember } from "@/components/defense-result-form";
import { GradingRulesForm } from "@/components/grading-rules-form";
import { FlashToast } from "@/components/toast";
import { Alert, BackLink, Badge, PageHeader, searchParam } from "@/components/ui";
import { staffRoles } from "@/lib/auth-roles";
import { requireUser } from "@/lib/current-user";
import { attemptLabel, OUTCOME_LABELS, outcomeTone } from "@/lib/defense-grading";
import { longDate } from "@/lib/labels";
import { getResultSheet } from "@/lib/services/defense-results";

export const metadata: Metadata = { title: "Resultado de la defensa" };

const flash: Record<string, string> = {
  guardado: "Resultado guardado. Se avisó a los estudiantes y las actas están listas.",
  corregido: "Resultado corregido. Se avisó a los estudiantes; las actas conservan su número.",
};

const comma = (value: number) => value.toFixed(2).replace(".", ",");

export default async function DefenseResultPage(props: PageProps<"/tribunales/resultados/[id]">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  const user = await requireUser(staffRoles);
  const { id } = await props.params;
  const ok = searchParam((await props.searchParams).ok);
  const registrationId = Number(id);
  const sheet = Number.isInteger(registrationId) && registrationId > 0 ? await getResultSheet(registrationId) : null;
  if (!sheet) notFound();
  const { tribunal, rules, members } = sheet;

  const gradeable: GradeMember[] = members.flatMap((member) =>
    member.attempt === null
      ? []
      : [
          {
            studentId: member.student_id,
            name: member.name,
            attempt: member.attempt,
            saved: member.current
              ? {
                  attendance:
                    member.current.outcome === "ABSENT" || member.current.outcome === "WITHDRAWN" ? member.current.outcome : "PRESENT",
                  written: member.current.written_grade,
                  president: member.current.oral_president,
                  memberOne: member.current.oral_member_one,
                  memberTwo: member.current.oral_member_two,
                }
              : null,
          },
        ],
  );
  const observations = members.find((member) => member.current)?.current?.observations ?? null;
  const history = members
    .flatMap((member) => member.results.map((result) => ({ ...result, name: member.name })))
    .sort((a, b) => b.attempt - a.attempt || a.name.localeCompare(b.name));
  const corrected = gradeable.some((member) => member.saved);

  return (
    <>
      <BackLink href="/tribunales/resultados">Volver a Resultados</BackLink>
      <PageHeader
        eyebrow={tribunal.career}
        title={tribunal.student_name}
        description={`${tribunal.title}. Defensa del ${longDate(tribunal.defense_date)}, ${tribunal.defense_time}, en ${tribunal.place}.`}
      />
      <FlashToast message={ok ? flash[ok] : undefined} />

      <div className="review-layout result-layout">
        <div className="stack" style={{ gap: 24 }}>
          <section className="panel-card" aria-labelledby="grades-title">
            <header className="panel-card-head">
              <div>
                <h2 id="grades-title">
                  {!sheet.started ? "Antes de la defensa" : corrected ? "Corregir resultado" : "Registrar resultado"}
                </h2>
                <p>
                  Copia las notas de la hoja que firmó el tribunal. Nota final = trabajo escrito × {rules.writtenWeight} % + promedio oral ×{" "}
                  {100 - rules.writtenWeight} %. Se aprueba con {comma(rules.passGrade)}.
                </p>
              </div>
            </header>
            <div className="panel-card-body">
              {!sheet.started ? (
                <Alert tone="info" title="La defensa todavía no empieza">
                  Podrás registrar la nota desde las {tribunal.defense_time} del {longDate(tribunal.defense_date)}. Por ahora solo puedes
                  registrar si un integrante desistió.
                </Alert>
              ) : null}
              {gradeable.length ? (
                <DefenseResultForm
                  started={sheet.started}
                  action={recordResultsAction.bind(null, registrationId)}
                  members={gradeable}
                  rules={rules}
                  tribunal={{ president: tribunal.president, memberOne: tribunal.member_one, memberTwo: tribunal.member_two }}
                  observations={observations}
                />
              ) : sheet.started ? (
                <Alert tone="info" title="No hay integrantes por calificar en esta fecha">
                  Sus casos ya quedaron cerrados en una defensa anterior.
                </Alert>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="stack" style={{ gap: 24 }}>
          {sheet.state === "NEEDS_DATE" ? (
            <section className="panel-card next-defense">
              <div className="panel-card-body stack" style={{ gap: 12 }}>
                <h2>
                  <CalendarClock aria-hidden="true" /> Falta programar la nueva defensa
                </h2>
                <p className="text-muted">Se usa el mismo tribunal; puedes cambiar fecha, lugar o docentes. Se avisa a los estudiantes.</p>
                <Link className="btn btn-primary" href={`/tribunales/calendario?reprogramar=${registrationId}`}>
                  Programar nueva defensa
                </Link>
              </div>
            </section>
          ) : null}

          <section className="panel-card" aria-labelledby="actas-title">
            <header className="panel-card-head">
              <h2 id="actas-title">Actas</h2>
            </header>
            {history.length ? (
              <ul className="acta-list">
                {history.map((result) => (
                  <li key={result.id}>
                    <div>
                      <strong>{result.name}</strong>
                      <small>
                        {attemptLabel(result.attempt)} · {longDate(result.defense_date)}
                      </small>
                    </div>
                    <Badge tone={outcomeTone(result.outcome)}>
                      {OUTCOME_LABELS[result.outcome]}
                      {result.final_grade !== null ? ` · ${comma(result.final_grade)}` : ""}
                    </Badge>
                    {result.acta_number ? (
                      <a className="btn btn-secondary btn-sm" href={`/api/actas/${result.id}`} target="_blank" rel="noreferrer">
                        <FileText aria-hidden="true" /> {result.acta_number}
                      </a>
                    ) : (
                      <small className="text-muted">Sin acta</small>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="panel-card-body text-muted">Al guardar el resultado se genera un acta por integrante, con número único.</p>
            )}
          </section>

          <section className="panel-card" aria-labelledby="tribunal-title">
            <header className="panel-card-head">
              <h2 id="tribunal-title">Tribunal</h2>
            </header>
            <dl className="tribunal-roles">
              <div>
                <dt>Presidente/a</dt>
                <dd>{tribunal.president}</dd>
              </div>
              <div>
                <dt>Miembro</dt>
                <dd>{tribunal.member_one}</dd>
              </div>
              <div>
                <dt>Miembro</dt>
                <dd>{tribunal.member_two}</dd>
              </div>
              <div>
                <dt>Tutor/a (no califica)</dt>
                <dd>{tribunal.tutor}</dd>
              </div>
            </dl>
          </section>

          {user.role === "ADMIN" ? (
            <details className="panel-card rules-card">
              <summary>
                <Settings2 aria-hidden="true" /> Reglas de la nota
                <small>
                  {rules.writtenWeight} % escrito · aprueba con {comma(rules.passGrade)} · {rules.maxAttempts}{" "}
                  {rules.maxAttempts === 1 ? "defensa" : "defensas"}
                </small>
              </summary>
              <div className="panel-card-body">
                <GradingRulesForm rules={rules} />
              </div>
            </details>
          ) : null}
        </aside>
      </div>
    </>
  );
}
