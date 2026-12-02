import "server-only";
import type { CurrentUser } from "@/lib/current-user";
import { pgErrorCode } from "@/lib/db";
import {
  createRegistration,
  deleteDraft,
  deleteScan,
  getActiveMembership,
  hasTeammate,
  inviteTeammate,
  leaveRegistration,
  removeSignature,
  removeTeammate,
  respondInvitation,
  saveScan,
  saveSignature,
  submitRegistration,
  withdrawSubmission,
  personalDataChanged,
  updateProposal,
} from "@/lib/data/pat";
import { getStudentByUserId, updateStudentPersonalData, type StudentRow } from "@/lib/data/students";
import { formatDataFor, profileComplete, samePersonalData } from "@/lib/profile-rules";
import { listTeachers } from "@/lib/data/teachers";
import { findTeacher } from "@/lib/teacher-rules";
import { personalDefaults } from "@/lib/pat-defaults";
import { approvalOptionsFor, isComplexivo, type PatExtraData } from "@/lib/pat-options";
import { notify, registrationSnapshot } from "@/lib/notify";
import { failure, invalid, success, type ServiceResult } from "@/lib/services/result";
import { personalInput, proposalInput } from "@/lib/pat-input";
import { patProposalSchema, studentPersonalSchema } from "@/lib/validation";

export const MAX_SCAN_BYTES = 5 * 1024 * 1024;
const MAX_SIGNATURE_CHARS = 400_000;
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const NOT_EDITABLE = failure(409, "not_editable", "El registro ya está en revisión o aprobado y no se puede modificar.");
const ONLY_LEADER = failure(403, "only_leader", "Esa acción solo la puede hacer quien creó el registro.");

type Membership = NonNullable<Awaited<ReturnType<typeof getActiveMembership>>>;
type Context = { student: StudentRow; membership: Membership | null };

/** Opciones de aprobación que ofrece la carrera del estudiante. */
export const studentApprovalOptions = (student: StudentRow) =>
  approvalOptionsFor({ approval_option: student.career_approval_option, offers_complexivo: student.career_offers_complexivo });

const PROFILE_INCOMPLETE = failure(
  422,
  "profile_incomplete",
  "Completa tus datos en «Mis datos» antes de registrar tu PAT.",
);

const WRONG_OPTION = invalid({ approvalOption: ["Elige una de las opciones de aprobación de tu carrera."] });

/**
 * El tutor/a solicitado/a se elige del catálogo de docentes: se guarda con su nombre oficial y
 * su título (lo escrito a mano no se acepta). Es opcional.
 */
async function withCatalogTutor<T extends { requestedTutor?: string; requestedTutorTitle?: string }>(
  proposal: T,
): Promise<{ ok: true; data: T } | { ok: false; error: ReturnType<typeof invalid> }> {
  if (!proposal.requestedTutor) return { ok: true, data: { ...proposal, requestedTutorTitle: undefined } };
  const teacher = findTeacher(await listTeachers({ onlyActive: true }), proposal.requestedTutor);
  if (!teacher) return { ok: false, error: invalid({ requestedTutor: ["Elige un docente de la lista."] }) };
  return { ok: true, data: { ...proposal, requestedTutor: teacher.name, requestedTutorTitle: teacher.title ?? undefined } };
}

async function context(user: CurrentUser): Promise<ServiceResult<Context>> {
  if (user.role !== "STUDENT") return failure(403, "forbidden", "Solo los estudiantes tienen registro PAT 2.");
  const student = await getStudentByUserId(user.id);
  if (!student) {
    return failure(404, "no_profile", "Tu perfil académico aún no está registrado. Comunícate con secretaría.");
  }
  return success({ student, membership: await getActiveMembership(student.id) });
}

export async function createPat(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  if (ctx.data.membership) return failure(409, "already_member", "Ya formas parte de un registro PAT 2.");

  let student = ctx.data.student;
  // Versiones anteriores de la app envían los datos informativos junto con la propuesta:
  // si el perfil aún no los tiene, se guardan en «Mis datos».
  if (!profileComplete(student) && "hasNee" in input) {
    const personal = studentPersonalSchema.safeParse(personalInput(input));
    if (personal.success) {
      await updateStudentPersonalData(user.id, personal.data);
      student = (await getStudentByUserId(user.id)) ?? student;
    }
  }
  if (!profileComplete(student)) return PROFILE_INCOMPLETE;

  const parsed = patProposalSchema.safeParse(proposalInput(input));
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  if (!studentApprovalOptions(student).includes(parsed.data.approvalOption)) return WRONG_OPTION;
  const tutored = await withCatalogTutor(parsed.data);
  if (!tutored.ok) return tutored.error;
  const proposal = { data: tutored.data };
  try {
    await createRegistration(student.id, user.id, proposal.data);
  } catch (error) {
    if (pgErrorCode(error) === "23505") return failure(409, "already_member", "Ya formas parte de un registro PAT 2.");
    throw error;
  }
  return success();
}

export async function editProposal(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "LEADER") return ONLY_LEADER;
  const parsed = patProposalSchema.safeParse(proposalInput(input));
  if (!parsed.success) return invalid(parsed.error.flatten().fieldErrors);
  if (!studentApprovalOptions(student).includes(parsed.data.approvalOption)) return WRONG_OPTION;
  const tutored = await withCatalogTutor(parsed.data);
  if (!tutored.ok) return tutored.error;
  const proposal = { data: tutored.data };
  if (isComplexivo(proposal.data.approvalOption) && (await hasTeammate(membership.registration_id))) {
    return failure(409, "has_teammate", "Para elegir el examen complexivo, primero quita a tu compañero/a.");
  }
  const before = proposal.data.participationType === "INDIVIDUAL" ? await registrationSnapshot(membership.registration_id) : null;
  if (!(await updateProposal(membership.registration_id, student.id, user.id, proposal.data))) return NOT_EDITABLE;
  // Al pasar a individual el compañero/a sale del registro: se le avisa.
  const removed = before?.people.find((person) => person.role === "MEMBER");
  if (before && removed) await notify.teammateRemoved(before.title, `${student.name} ${student.lastname}`, removed);
  return success();
}

/** Datos informativos del formato tal como están en «Mis datos» (los usa la app para prellenar). */
export async function getPersonalDefaults(user: CurrentUser): Promise<ServiceResult<PatExtraData>> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { student } = ctx.data;
  return success(personalDefaults(student.semester, formatDataFor(student)));
}

/** El estudiante guarda sus datos del formato en «Mis datos». Anula su firma si ya firmó un borrador. */
export async function editPersonal(user: CurrentUser, input: Record<string, unknown>): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const personal = studentPersonalSchema.safeParse(personalInput(input));
  if (!personal.success) return invalid(personal.error.flatten().fieldErrors);
  await updateStudentPersonalData(user.id, personal.data);
  // Solo si de verdad cambió algo: guardar lo mismo no obliga a firmar de nuevo.
  if (!samePersonalData(ctx.data.student.personal_data, personal.data)) {
    await personalDataChanged(ctx.data.student.id, user.id);
  }
  return success();
}

export async function removeDraft(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "LEADER") return ONLY_LEADER;
  const before = await registrationSnapshot(membership.registration_id);
  if (!(await deleteDraft(membership.registration_id, student.id))) {
    return failure(409, "not_draft", "Solo se puede eliminar un registro en borrador.");
  }
  const others = before?.people.filter((person) => person.student_id !== student.id) ?? [];
  if (before && others.length) await notify.draftDeleted(before.title, `${student.name} ${student.lastname}`, others);
  return success();
}

const inviteErrors: Record<string, ReturnType<typeof failure>> = {
  "not-editable": NOT_EDITABLE,
  "not-group": failure(409, "not_group", "Para invitar a alguien, cambia el mecanismo de desarrollo y presentación a «En pareja»."),
  "invalid-teammate": failure(422, "invalid_teammate", "Ese estudiante no está disponible: debe estar activo y ser de tu carrera."),
  busy: failure(409, "teammate_busy", "Ese estudiante ya forma parte de otro registro PAT 2."),
};

export async function invite(user: CurrentUser, teammateStudentId: number): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "LEADER") return ONLY_LEADER;
  if (!Number.isInteger(teammateStudentId) || teammateStudentId <= 0) return inviteErrors["invalid-teammate"];
  const before = await registrationSnapshot(membership.registration_id);
  const result = await inviteTeammate(membership.registration_id, student.id, teammateStudentId, user.id);
  if (result !== "ok") return inviteErrors[result];
  // Si reemplazó a otro compañero/a, a esa persona también se le avisa.
  const replaced = before?.people.find((person) => person.role === "MEMBER" && person.student_id !== teammateStudentId);
  if (before && replaced) await notify.teammateRemoved(before.title, `${student.name} ${student.lastname}`, replaced);
  await notify.invitation(membership.registration_id, teammateStudentId);
  return success();
}

export async function dropTeammate(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "LEADER") return ONLY_LEADER;
  const before = await registrationSnapshot(membership.registration_id);
  if (!(await removeTeammate(membership.registration_id, student.id, user.id))) return NOT_EDITABLE;
  const removed = before?.people.find((person) => person.role === "MEMBER");
  if (before && removed) await notify.teammateRemoved(before.title, `${student.name} ${student.lastname}`, removed);
  return success();
}

export async function answerInvitation(user: CurrentUser, accept: boolean): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.status !== "INVITED") {
    return failure(409, "no_invitation", "La invitación ya no está disponible.");
  }
  if (!(await respondInvitation(membership.registration_id, student.id, user.id, accept))) return NOT_EDITABLE;
  await notify.invitationAnswered(membership.registration_id, student.id, accept, `${student.name} ${student.lastname}`);
  return success();
}

export async function leave(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "MEMBER") {
    return failure(403, "only_member", "Quien creó el registro no puede salir; puede eliminar el borrador.");
  }
  if (!(await leaveRegistration(membership.registration_id, student.id, user.id))) return NOT_EDITABLE;
  await notify.teammateLeft(membership.registration_id, `${student.name} ${student.lastname}`);
  return success();
}

export async function sign(user: CurrentUser, image: unknown, method: unknown): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.status !== "ACCEPTED") {
    return failure(403, "not_member", "No eres integrante de este registro.");
  }
  if (method !== "DRAW" && method !== "PHOTO") return failure(422, "invalid_method", "Método de firma no válido.");

  const prefix = "data:image/png;base64,";
  if (typeof image !== "string" || !image.startsWith(prefix) || image.length > MAX_SIGNATURE_CHARS) {
    return failure(422, "invalid_signature", "La imagen de la firma no es válida o es demasiado grande.");
  }
  const bytes = Buffer.from(image.slice(prefix.length), "base64");
  if (bytes.length < 200 || !bytes.subarray(0, 8).equals(PNG_MAGIC)) {
    return failure(422, "invalid_signature", "La imagen de la firma no es válida.");
  }
  return (await saveSignature(membership.registration_id, student.id, user.id, image, method))
    ? success()
    : NOT_EDITABLE;
}

export async function unsign(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership) return failure(404, "no_registration", "No tienes un registro PAT 2.");
  return (await removeSignature(membership.registration_id, student.id, user.id)) ? success() : NOT_EDITABLE;
}

export async function uploadScan(user: CurrentUser, fileName: string, content: Buffer): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.status !== "ACCEPTED") {
    return failure(403, "not_member", "No eres integrante de este registro.");
  }
  if (content.length === 0) return invalid({ scan: ["Selecciona el archivo PDF escaneado."] });
  if (content.length > MAX_SCAN_BYTES) {
    return invalid({ scan: ["El archivo supera 5 MB. Escanéalo con menor resolución."] });
  }
  if (!content.subarray(0, 5).equals(Buffer.from("%PDF-"))) return invalid({ scan: ["El archivo debe ser un PDF."] });
  // Cada integrante sube su propio formato firmado.
  return (await saveScan(membership.registration_id, student.id, user.id, fileName || "formato.pdf", content))
    ? success()
    : NOT_EDITABLE;
}

export async function removeScan(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership) return failure(404, "no_registration", "No tienes un registro PAT 2.");
  return (await deleteScan(membership.registration_id, student.id, user.id)) ? success() : NOT_EDITABLE;
}

export async function submit(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "LEADER") return ONLY_LEADER;
  const result = await submitRegistration(membership.registration_id, student.id, user.id);
  if (!result.ok) {
    return failure(409, "incomplete", `Aún faltan requisitos: ${result.missing.join("; ")}.`);
  }
  await notify.submitted(membership.registration_id);
  return success();
}

/** Retirar de revisión: solo el autor y solo mientras secretaría no lo haya revisado. */
export async function withdraw(user: CurrentUser): Promise<ServiceResult> {
  const ctx = await context(user);
  if (!ctx.ok) return ctx;
  const { membership, student } = ctx.data;
  if (!membership || membership.role !== "LEADER") return ONLY_LEADER;
  return (await withdrawSubmission(membership.registration_id, student.id, user.id))
    ? success()
    : failure(409, "not_pending", "Solo se puede retirar un registro que está en revisión y aún no fue revisado.");
}
