import { patArticulations, type PatExtraData } from "@/lib/pat-options";
import type { PatDocumentData } from "@/lib/pat-document-types";
import type { PatDetail, PatMember } from "@/lib/data/pat";

const sexLabel: Record<string, string> = { MASCULINO: "Masculino", FEMENINO: "Femenino" };

/** Versión del documento: cambia cada vez que se modifica el registro. */
export function documentVersion(updatedAt: Date): string {
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Guayaquil",
  }).format(updatedAt);
}

/** Datos del formato PAT-04-F-002 a partir del registro guardado. */
export function patDocumentData(
  detail: PatDetail,
  { withSignatures = true, studentId }: { withSignatures?: boolean; studentId?: number } = {},
): PatDocumentData {
  const r = detail.registration;
  const accepted = detail.members.filter((member) => member.status === "ACCEPTED");
  const fullName = (member: PatMember) => `${member.lastname} ${member.name}`; // El formato pide apellidos y nombres.
  return {
    registrationId: r.id,
    version: documentVersion(r.updated_at),
    participationType: r.participation_type,
    approvalOption: r.approval_option,
    careerOption: (detail.members.find((m) => m.role === "LEADER") ?? detail.members[0])?.career_approval_option,
    modality: r.modality,
    requestedTutor: r.requested_tutor,
    requestedTutorTitle: r.requested_tutor_title,
    title: r.title,
    proposal: r.problem,
    researchLine: r.research_line,
    articulationDetails: r.articulation_details ?? {},
    // Cada estudiante presenta su propio formato: con studentId solo sale su copia.
    members: accepted
      .filter((member) => studentId === undefined || member.student_id === studentId)
      .map((member) => ({
        ...member.extra_data,
        fullName: fullName(member),
        partnerName: accepted.find((other) => other.student_id !== member.student_id)
          ? fullName(accepted.find((other) => other.student_id !== member.student_id)!)
          : undefined,
        cedula: member.cedula ?? "",
        sex: member.sex ? sexLabel[member.sex] ?? member.sex : "",
        faculty: member.faculty,
        career: member.career,
        institutionalEmail: member.email,
        personalEmail: member.personal_email ?? "",
        phone: member.phone ?? "",
        landline: member.landline ?? "",
        semester: member.semester,
        signature: withSignatures ? member.signature : null,
      })),
  };
}

export function proposalFormValues(detail: PatDetail): Record<string, string> {
  const r = detail.registration;
  const details = r.articulation_details ?? {};
  const selected = patArticulations.find(({ value }) => details[value]);
  return {
    approvalOption: r.approval_option,
    modality: r.modality ?? "",
    participationType: r.participation_type,
    requestedTutor: r.requested_tutor ?? "",
    requestedTutorTitle: r.requested_tutor_title ?? "",
    title: r.title,
    proposal: r.problem ?? "",
    researchLine: r.research_line ?? "",
    articulationType: selected?.value ?? "",
  };
}

/** Datos informativos como campos planos del formulario web. */
export function personalFormValues(member: PatMember): Record<string, string> {
  return formatFormValues(member.extra_data);
}

export function formatFormValues(extra: PatExtraData | null | undefined): Record<string, string> {
  extra = extra ?? {};
  const values = Object.fromEntries(
    Object.entries(extra).filter(([, value]) => typeof value === "string"),
  ) as Record<string, string>;
  const disabilities = extra.disabilities ?? [];
  return {
    ...values,
    hasDisability: disabilities.length ? "on" : "",
    ...Object.fromEntries(disabilities.map((item) => [`disability_${item.type}`, String(item.degree)])),
    hasNee: typeof extra.hasNee === "boolean" ? String(extra.hasNee) : "",
  };
}
