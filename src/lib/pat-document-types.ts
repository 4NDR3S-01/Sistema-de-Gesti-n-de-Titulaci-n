import type { ArticulationDetails, PatExtraData } from "@/lib/pat-options";

/** Datos del formato PAT-04-F-002 (los usa el generador de PDF del servidor). */
export type PatDocumentMember = {
  fullName: string;
  cedula: string;
  sex: string;
  faculty: string;
  career: string;
  institutionalEmail: string;
  personalEmail: string;
  phone: string;
  landline: string;
  semester?: number | null;
  signature?: string | null;
  /** En pareja, apellidos y nombres del otro integrante (va debajo de «Grupal»). */
  partnerName?: string;
} & PatExtraData;

export type PatDocumentData = {
  registrationId: number;
  version: string;
  participationType: "INDIVIDUAL" | "GRUPAL";
  approvalOption: string;
  /** Opción que asigna la carrera (fila 1 del formato); con complexivo se imprime vacía. */
  careerOption?: string;
  modality: string | null;
  requestedTutor?: string | null;
  requestedTutorTitle?: string | null;
  title: string;
  /** Propuesta del trabajo (solo Trabajo de Integración Curricular). */
  proposal: string | null;
  researchLine: string | null;
  articulationDetails: ArticulationDetails;
  members: PatDocumentMember[];
};
