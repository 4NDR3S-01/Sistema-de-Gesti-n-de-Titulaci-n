import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gavel, Trash2 } from "lucide-react";
import { deleteRegistrationAction, revertApprovalAction, reviewPatAction } from "@/app/(app)/aprobacion-pat-2/actions";
import { ConfirmButton } from "@/components/form-controls";
import { PatPdfButton, PdfViewerButton } from "@/components/pat-document";
import { MemberDataSummary, MembersList, ProposalSummary, Timeline } from "@/components/pat-parts";
import { ReviewForm } from "@/components/review-form";
import { ResubmissionNotice, ReviewChecklist, SamePurposeBanner, SimilarTopics } from "@/components/review-insights";
import { RevertApprovalForm } from "@/components/revert-approval-form";
import { FlashToast } from "@/components/toast";
import { getReviewInsights } from "@/lib/services/review";
import { Alert, BackLink, Badge, PageHeader } from "@/components/ui";
import { getPatDetail } from "@/lib/data/pat";
import { patStatusLabel, patStatusTone, shortDateTime } from "@/lib/labels";
import { requireUser } from "@/lib/current-user";
import { staffRoles } from "@/lib/auth-roles";

export const metadata: Metadata = { title: "Revisión de registro PAT 2" };

const HISTORY_SHOWN = 8;

const flashMessages: Record<string, string> = {
  aprobado: "Tema aprobado. Sigue con este registro.",
  devuelto: "Registro devuelto. Sigue con este registro.",
  revertido: "Aprobación revertida: el registro vuelve a revisión y se avisó a los estudiantes.",
};

export default async function PatReviewPage(props: PageProps<"/aprobacion-pat-2/[id]">) {
  // Se verifica aquí y no solo en el layout: Next genera layout y página en paralelo.
  const user = await requireUser(staffRoles);
  const { id } = await props.params;
  const registrationId = Number(id);
  if (!Number.isInteger(registrationId) || registrationId <= 0) notFound();

  const detail = await getPatDetail(registrationId);
  // Los borradores siguen siendo privados de los estudiantes.
  if (!detail || detail.registration.status === "DRAFT") notFound();

  const { registration: r, members, scans } = detail;
  const insights = await getReviewInsights(detail);
  const flash = await props.searchParams;
  const ok = typeof flash.ok === "string" ? flash.ok : undefined;
  const recent = detail.events.slice(0, HISTORY_SHOWN);
  const older = detail.events.slice(HISTORY_SHOWN);
  const accepted = members.filter((member) => member.status === "ACCEPTED");
  const scanOf = (studentId: number) => scans.find((item) => item.student_id === studentId);

  return (
    <>
      <BackLink href="/aprobacion-pat-2">Volver a Aprobación</BackLink>
      <FlashToast message={ok ? flashMessages[ok] : undefined} />
      <PageHeader
        eyebrow={`${r.career}, ${r.faculty}`}
        title={r.members_label}
        description={`${r.participation_type === "GRUPAL" ? "Trabajo grupal" : "Trabajo individual"}. Enviado el ${r.submitted_at ? shortDateTime(r.submitted_at) : "—"}`}
        actions={<Badge tone={patStatusTone(r.status)}>{patStatusLabel(r.status)}</Badge>}
      />

      {/* Lo más importante para decidir va primero y a todo el ancho. */}
      {r.status === "PENDING" ? <SamePurposeBanner items={insights.similar} title={r.title} /> : null}
      {insights.resubmission ? <ResubmissionNotice data={insights.resubmission} /> : null}

      <div className="review-layout">
        <div className="stack">
          <section className="panel-card">
            <header className="panel-card-head">
              <h2>Propuesta</h2>
            </header>
            <ProposalSummary detail={detail} />
          </section>

          <SimilarTopics items={insights.similar} title={r.title} />

          <section className="panel-card">
            <header className="panel-card-head">
              <h2>Documento</h2>
            </header>
            <div className="panel-card-body stack" style={{ gap: 14 }}>
              <p className="text-muted" style={{ fontSize: 14 }}>
                Cada integrante presenta su propio formato.
              </p>
              {accepted.map((member) => {
                const scan = scanOf(member.student_id);
                const name = `${member.lastname} ${member.name}`;
                return (
                  <div key={member.id} className="member-document">
                    <div>
                      <strong>{name}</strong>
                      <small className="text-muted">
                        {scan ? `Subió su formato escaneado (${scan.file_name})` : member.signature ? "Firmó en el sistema" : "Sin firma"}
                      </small>
                    </div>
                    <span className="pdf-actions">
                      <PatPdfButton
                        registrationId={r.id}
                        studentId={member.student_id}
                        label="Ver formato"
                        className="btn btn-secondary btn-sm"
                      />
                      {scan && (
                        <PdfViewerButton
                          href={`/api/pat/${r.id}/escaneado?integrante=${member.student_id}`}
                          title={`Escaneado de ${name}`}
                          label="Ver escaneado"
                          className="btn btn-ghost btn-sm"
                        />
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel-card">
            <header className="panel-card-head">
              <h2>Integrantes</h2>
            </header>
            <MembersList members={members} scans={scans} />
          </section>

          {accepted.map((member) => (
            <section className="panel-card" key={member.id}>
              <header className="panel-card-head">
                <div>
                  <h2>
                    {member.name} {member.lastname}
                  </h2>
                  <p>
                    {member.email}
                    {member.role === "LEADER" && accepted.length > 1 ? " · creó el registro" : ""}
                  </p>
                </div>
                {member.signature ? (
                  // eslint-disable-next-line @next/next/no-img-element -- firma en data URL
                  <img className="member-signature is-large" src={member.signature} alt={`Firma de ${member.name}`} />
                ) : (
                  <Badge tone={scanOf(member.student_id) ? "info" : "warning"}>
                    {scanOf(member.student_id) ? "Firma en su escaneado" : "Sin firma"}
                  </Badge>
                )}
              </header>
              <div className="panel-card-body">
                <MemberDataSummary member={member} />
              </div>
            </section>
          ))}

          <section className="panel-card">
            <header className="panel-card-head">
              <h2>Historial</h2>
            </header>
            <div className="panel-card-body">
              <Timeline events={recent} />
              {older.length ? (
                <details className="history-more">
                  <summary>Ver todo ({detail.events.length} movimientos)</summary>
                  <Timeline events={older} />
                </details>
              ) : null}
            </div>
          </section>

          {user.role === "ADMIN" && (
            <section className="panel-card is-danger-zone">
              <header className="panel-card-head">
                <h2>Administración</h2>
              </header>
              <div className="panel-card-body stack" style={{ gap: 10 }}>
                <p className="text-muted" style={{ fontSize: 14 }}>
                  Elimina el registro con sus firmas, escaneados, historial, tribunal y proyecto. Los estudiantes siguen en el sistema y
                  podrán registrar un tema nuevo.
                </p>
                <form action={deleteRegistrationAction.bind(null, r.id)}>
                  <ConfirmButton
                    className="btn btn-danger-ghost btn-sm"
                    title="¿Eliminar este registro?"
                    message={`Se eliminará «${r.title}» de ${r.members_label}. No se puede deshacer.`}
                    confirmLabel="Eliminar registro"
                    requireText="ELIMINAR"
                  >
                    <Trash2 aria-hidden="true" /> Eliminar registro
                  </ConfirmButton>
                </form>
              </div>
            </section>
          )}
        </div>

        <aside className="review-aside">
          {r.status === "PENDING" ? (
            <section className="panel-card is-decision" aria-labelledby="decision-title">
              <header className="panel-card-head">
                <h2 id="decision-title">Tu decisión</h2>
              </header>
              <div className="decision-checks">
                <ReviewChecklist items={insights.checklist} />
              </div>
              <ReviewForm
                action={reviewPatAction.bind(null, r.id)}
                nextId={insights.nextPendingId}
                registrationId={r.id}
                conflicts={insights.similar.filter((item) => item.level === "same" && item.status === "APPROVED")}
              />
            </section>
          ) : (
            <section className="panel-card is-decision" aria-labelledby="decision-title">
              <header className="panel-card-head">
                <h2 id="decision-title">Decisión registrada</h2>
              </header>
              <div className="panel-card-body stack" style={{ gap: 10 }}>
                <p className="text-muted" style={{ fontSize: 14 }}>
                  {r.reviewer_name ?? "Personal de secretaría"}
                  {r.reviewed_at && `, ${shortDateTime(r.reviewed_at)}`}
                </p>
                {r.observations && <p className="observations">{r.observations}</p>}
                {r.status === "RETURNED" && <Alert tone="info">Volverá a la bandeja cuando los estudiantes lo reenvíen.</Alert>}
                {r.status === "APPROVED" && !r.has_tribunal && (
                  <>
                    <Link className="btn btn-primary" href={`/tribunales?registro=${r.id}`}>
                      <Gavel aria-hidden="true" /> {r.has_draft ? "Continuar el borrador del tribunal" : "Asignar tribunal"}
                    </Link>
                    <RevertApprovalForm action={revertApprovalAction.bind(null, r.id)} />
                  </>
                )}
                {r.status === "APPROVED" && r.has_tribunal && (
                  <p className="text-muted" style={{ fontSize: 13 }}>
                    Ya tiene tribunal. Para revertir la aprobación, primero anula su convocatoria en Tribunales.
                  </p>
                )}
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
