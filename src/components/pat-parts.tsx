import { ExpandableText } from "@/components/expandable-text";
import {
  Check,
  Undo2,
  CircleCheck,
  CircleDashed,
  Clock3,
  Crown,
  FileCheck2,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui";
import type { PatDetail, PatEvent, PatMember } from "@/lib/data/pat";
import { dayMonthYear, shortDateTime } from "@/lib/labels";
import { ageFrom, isComplexivo, patArticulations } from "@/lib/pat-options";
import { eventLabels, personalDataComplete, type Requirement } from "@/lib/pat-rules";

const sexLabel: Record<string, string> = { MASCULINO: "Masculino", FEMENINO: "Femenino" };

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/* -------------------------------------------------------------- Propuesta */

export function ProposalSummary({ detail }: { detail: PatDetail }) {
  const r = detail.registration;
  const details = r.articulation_details ?? {};
  const articulations = patArticulations.filter((option) => details[option.value] !== undefined);
  const missing = <span className="text-muted">Sin registrar</span>;

  // El examen complexivo no lleva tema, propuesta, línea, articulación ni tutor.
  if (isComplexivo(r.approval_option)) {
    return (
      <section className="review-section">
        <p className="review-title">{r.approval_option}</p>
        <p className="text-muted" style={{ fontSize: 14, marginTop: 6 }}>
          Individual. Sin tema, propuesta, línea de investigación ni tutor: en el formato dicen «No aplica».
        </p>
      </section>
    );
  }

  return (
    <>
      <section className="review-section">
        <p className="text-muted" style={{ fontSize: 14 }}>
          {r.approval_option}
        </p>
        <p className="text-muted" style={{ fontSize: 14 }}>
          {r.modality || "Modalidad sin registrar"}
        </p>
        {r.legacy_modality ? (
          <p className="text-muted" style={{ fontSize: 13 }}>
            Modalidad anterior: {r.legacy_modality}
          </p>
        ) : null}
        <p className="review-title" style={{ marginTop: 6 }}>
          {r.title}
        </p>
      </section>
      <section className="review-section">
        <h3 className="review-heading">Propuesta del trabajo de titulación</h3>
        {r.problem ? <ExpandableText className="review-problem" text={r.problem} /> : <p className="review-problem">{missing}</p>}
      </section>
      <section className="review-section">
        <dl className="readonly-grid">
          <div className="is-wide">
            <dt>Línea de investigación ULEAM</dt>
            <dd>{r.research_line || missing}</dd>
          </div>
          <div>
            <dt>Mecanismo de desarrollo y presentación</dt>
            <dd>{r.participation_type === "GRUPAL" ? "En pareja" : "Individual"}</dd>
          </div>
          <div>
            <dt>Tutor/a solicitado/a</dt>
            <dd>
              {r.requested_tutor || <span className="text-muted">Sin sugerencia</span>}
              {r.requested_tutor_title ? <small className="text-muted" style={{ display: "block" }}>{r.requested_tutor_title}</small> : null}
            </dd>
          </div>
        </dl>
        <h3 className="review-heading" style={{ marginTop: 18 }}>
          Articulación con funciones sustantivas
        </h3>
        {articulations.length ? (
          <dl className="readonly-grid">
            {articulations.map((option) => (
              <div key={option.value} className="is-wide">
                <dt>{option.label}</dt>
                <dd>{details[option.value] || missing}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted">No se articula con proyectos.</p>
        )}
      </section>
    </>
  );
}

/* -------------------------------------------------------------- Integrantes */

function memberState(
  member: PatMember,
  signedByScan: boolean,
): { label: string; tone: "success" | "warning" | "neutral" | "info" } {
  if (member.status === "INVITED") return { label: "Invitación pendiente", tone: "warning" };
  if (member.signature) return { label: "Firmó", tone: "success" };
  if (signedByScan) return { label: "Firmó (escaneado)", tone: "success" };
  if (!personalDataComplete(member.extra_data)) return { label: "Faltan sus datos", tone: "warning" };
  return { label: "Falta su firma", tone: "info" };
}

export function MemberRow({
  member,
  isYou,
  signedByScan = false,
  showPrivate = true,
}: {
  member: PatMember;
  isYou?: boolean;
  signedByScan?: boolean;
  /** Muestra la cédula y la imagen de la firma (solo a su dueño y al personal). */
  showPrivate?: boolean;
}) {
  const name = `${member.lastname} ${member.name}`;
  const state = memberState(member, signedByScan);
  return (
    <li className="member-row">
      <span className={`member-avatar${member.status === "INVITED" ? " is-pending" : ""}`} aria-hidden="true">
        {initials(name)}
      </span>
      <span className="member-text">
        <strong>
          {name}
          {isYou && <span className="text-muted"> (tú)</span>}
          {member.role === "LEADER" && (
            <span className="member-role" title="Creó el registro">
              <Crown aria-hidden="true" /> Autor/a
            </span>
          )}
        </strong>
        <small>
          {member.email}
          {showPrivate && member.cedula && ` · C.I. ${member.cedula}`}
        </small>
      </span>
      {showPrivate && member.signature ? (
        // eslint-disable-next-line @next/next/no-img-element -- firma en data URL
        <img className="member-signature" src={member.signature} alt={`Firma de ${name}`} />
      ) : null}
      <Badge tone={state.tone}>{state.label}</Badge>
    </li>
  );
}

export function MembersList({
  members,
  youStudentId,
  scans = [],
}: {
  members: PatMember[];
  /** Estudiante que mira la lista; sin él, la mira el personal y ve todo. */
  youStudentId?: number;
  /** Escaneados firmados: cada integrante sube el suyo. */
  scans?: { student_id: number }[];
}) {
  return (
    <ul className="member-list-rows">
      {members.map((member) => (
        <MemberRow
          member={member}
          isYou={member.student_id === youStudentId}
          // Un estudiante no ve la cédula ni la firma de su compañero/a.
          showPrivate={youStudentId === undefined || member.student_id === youStudentId}
          signedByScan={scans.some((scan) => scan.student_id === member.student_id)}
          key={member.id}
        />
      ))}
    </ul>
  );
}

/** Datos informativos de cada integrante, en solo lectura (vista de secretaría). */
export function MemberDataSummary({ member }: { member: PatMember }) {
  const extra = member.extra_data;
  const age = ageFrom(extra.birthDate);
  const items = [
    { label: "Cédula", value: member.cedula },
    { label: "Sexo", value: member.sex ? sexLabel[member.sex] : null },
    { label: "Nivel y paralelo", value: [extra.level, extra.parallel && `paralelo ${extra.parallel}`].filter(Boolean).join(", ") },
    { label: "Nacimiento", value: extra.birthDate ? `${dayMonthYear(extra.birthDate)}${age !== null ? ` (${age} años)` : ""}` : null },
    { label: "Nacionalidad", value: extra.nationality },
    { label: "Estado civil", value: extra.maritalStatus },
    { label: "Residencia", value: [extra.parish, extra.canton, extra.province].filter(Boolean).join(", "), wide: true },
    { label: "Correo personal", value: member.personal_email },
    { label: "Celular", value: member.phone },
    { label: "Teléfono convencional", value: member.landline },
    {
      label: "Discapacidad",
      value: extra.disabilities?.length
        ? extra.disabilities.map((item) => `${item.type} ${item.degree} %`).join(", ")
        : "Ninguna",
      wide: true,
    },
    {
      label: "NEE no asociadas a la discapacidad",
      value: extra.hasNee === undefined ? null : extra.hasNee ? extra.neeDetail || "Sí" : "No",
      wide: true,
    },
  ];
  // Un dato que quedaría solo en su fila la ocupa entera: sin celdas grises vacías.
  let column = 0;
  const laid = items.map((item, index) => {
    const alone = !item.wide && column === 0 && (index === items.length - 1 || items[index + 1].wide);
    const wide = item.wide || alone;
    column = wide ? 0 : (column + 1) % 2;
    return { ...item, wide };
  });
  return (
    <dl className="readonly-grid">
      {laid.map((item) => (
        <div key={item.label} className={item.wide ? "is-wide" : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value || <span className="text-muted">Sin registrar</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/* -------------------------------------------------------------- Requisitos */

export function RequirementList({ items }: { items: Requirement[] }) {
  return (
    <ul className="requirement-list">
      {items.map((item) => (
        <li key={item.key} className={item.done ? "is-done" : undefined}>
          {item.done ? <CircleCheck aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
          <span>{item.label}</span>
          <span className="sr-only">{item.done ? "(listo)" : "(pendiente)"}</span>
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------- Historial */

const eventIcons: Record<string, LucideIcon> = {
  SIGNED: PenLine,
  SCAN_UPLOADED: FileCheck2,
  APPROVED: Check,
  APPROVAL_REVERTED: Undo2,
};

export function Timeline({ events, limit }: { events: PatEvent[]; limit?: number }) {
  const shown = limit ? events.slice(0, limit) : events;
  if (shown.length === 0) return <p className="text-muted">Sin actividad todavía.</p>;
  return (
    <ol className="timeline">
      {shown.map((event) => {
        const Icon = eventIcons[event.type] ?? Clock3;
        return (
          <li key={event.id} className={`timeline-item is-${event.type.toLowerCase()}`}>
            <span className="timeline-dot" aria-hidden="true">
              <Icon />
            </span>
            <div>
              {event.type === "SIGNATURES_RESET" ? (
                <p>{eventLabels[event.type]}</p>
              ) : (
                <p>
                  <strong>{event.actor_name ?? "Sistema"}</strong>{" "}
                  {(eventLabels[event.type] ?? event.type).replace(/^./, (c) => c.toLowerCase())}
                  {event.detail && event.type === "INVITED" && <> a {event.detail}</>}
                </p>
              )}
              {event.detail && ["RETURNED", "APPROVED", "APPROVAL_REVERTED"].includes(event.type) && (
                <p className="timeline-note">{event.detail}</p>
              )}
              <time dateTime={event.created_at.toISOString()}>{shortDateTime(event.created_at)}</time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------ Tarjeta del compañero */

const shortDay = new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "short", timeZone: "America/Guayaquil" });

/**
 * Quién es el compañero/a y en qué va: invitación, datos y firma, con lo que falta ahora.
 * No muestra su cédula, su firma ni sus datos informativos (cada uno ve solo lo suyo).
 */
export function TeammateCard({
  teammate,
  scanned,
  children,
}: {
  teammate: PatMember;
  /** Subió su propio formato escaneado. */
  scanned: boolean;
  /** Acciones del autor (cambiar o quitar). */
  children?: React.ReactNode;
}) {
  const name = `${teammate.lastname} ${teammate.name}`;
  const accepted = teammate.status === "ACCEPTED";
  const dataDone = accepted && personalDataComplete(teammate.extra_data);
  const signed = accepted && (Boolean(teammate.signature) || scanned);
  const steps = [
    {
      done: accepted,
      label: accepted ? "Aceptó la invitación" : "Invitación pendiente",
      when: accepted ? teammate.responded_at : teammate.invited_at,
      whenLabel: accepted ? "" : "enviada el ",
    },
    { done: dataDone, label: dataDone ? "Completó sus datos" : "Faltan sus datos" },
    { done: signed, label: signed ? (scanned && !teammate.signature ? "Subió su formato escaneado" : "Firmó su formato") : "Falta su firma" },
  ];
  const next = !accepted
    ? `Esperar a que ${teammate.name} acepte la invitación.`
    : !dataDone
      ? `Esperar a que ${teammate.name} complete sus datos en «Mis datos».`
      : !signed
        ? `Esperar a que ${teammate.name} firme su formato.`
        : `${teammate.name} ya hizo su parte.`;

  return (
    <div className="teammate-card">
      <div className="teammate-card-head">
        <span className={`member-avatar${accepted ? "" : " is-pending"}`} aria-hidden="true">
          {initials(name)}
        </span>
        <span className="member-text">
          <strong>{name}</strong>
          <small>
            {teammate.career} · {teammate.email}
          </small>
        </span>
        <Badge tone={signed ? "success" : accepted ? "info" : "warning"}>{signed ? "Listo" : accepted ? "En proceso" : "Invitado/a"}</Badge>
      </div>
      <ul className="teammate-steps">
        {steps.map((step) => (
          <li key={step.label} className={step.done ? "is-done" : undefined}>
            {step.done ? <CircleCheck aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
            <span>
              {step.label}
              {step.when ? <small className="text-muted"> ({step.whenLabel}{shortDay.format(new Date(step.when))})</small> : null}
            </span>
          </li>
        ))}
      </ul>
      <p className="teammate-next">
        <strong>Siguiente:</strong> {next}
      </p>
      {children}
    </div>
  );
}
