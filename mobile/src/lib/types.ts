/** Tipos de la API /api/v1 del servidor (mismos nombres de campo que la base). */

export type Role = "STUDENT" | "SECRETARY" | "ADMIN";
export type PatStatus = "DRAFT" | "PENDING" | "RETURNED" | "APPROVED";

export type User = {
  id: number;
  name: string;
  lastname: string;
  email: string;
  role: Role;
  roleLabel: string;
  hasPassword?: boolean;
};

export type Student = {
  id: number;
  name: string;
  lastname: string;
  email: string;
  cedula: string | null;
  semester: number | null;
  phone: string | null;
  sex: "MASCULINO" | "FEMENINO" | null;
  personal_email: string | null;
  address: string | null;
  landline: string | null;
  curriculum_changes: number | null;
  enrollment_year: number | null;
  career: string;
  faculty: string;
  /** Datos del formato que el estudiante llena en «Mis datos». */
  personal_data?: Record<string, unknown>;
  parallel?: string | null;
  academic_period?: string | null;
};

export type ProfileSection = {
  key: string;
  label: string;
  done: boolean;
  ownedBy: "student" | "secretaria";
};

/** Avance de «Mis datos»: el registro PAT exige tenerlo completo. */
export type Profile = { sections: ProfileSection[]; complete: boolean };

export type AppNotification = {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: "info" | "warning" | "danger" | "success";
};

export type Me = { user: User; student: Student | null; profile?: Profile | null; notifications: AppNotification[] };

export type ExtraData = Partial<{
  level: string;
  parallel: string;
  birthDate: string;
  nationality: string;
  maritalStatus: string;
  province: string;
  canton: string;
  parish: string;
  disabilities: { type: string; degree: number }[];
  hasNee: boolean;
  neeDetail: string;
}>;

export type Registration = {
  id: number;
  student_id: number;
  approval_option: string;
  modality: string | null;
  legacy_modality: string | null;
  participation_type: "INDIVIDUAL" | "GRUPAL";
  requested_tutor: string | null;
  requested_tutor_title: string | null;
  title: string;
  /** Propuesta del trabajo (V3). */
  problem: string | null;
  research_line: string | null;
  articulation_details: Partial<Record<"investigacion" | "vinculacion" | "docencia", string>>;
  status: PatStatus;
  observations: string | null;
  reviewed_at: string | null;
  reviewer_name: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  career: string;
  faculty: string;
  members_label: string;
  member_count: number;
  has_tribunal: boolean;
  /** Secretaría está armando su tribunal (borrador). */
  has_draft?: boolean;
  has_scan: boolean;
};

export type Member = {
  id: number;
  registration_id: number;
  student_id: number;
  role: "LEADER" | "MEMBER";
  status: "INVITED" | "ACCEPTED" | "DECLINED";
  /** Del compañero/a no llegan sus datos, su firma ni su cédula: solo el estado. */
  extra_data?: ExtraData;
  signature?: string | null;
  signature_method?: "DRAW" | "PHOTO" | null;
  signed_at: string | null;
  invited_at?: string;
  responded_at?: string | null;
  name: string;
  lastname: string;
  email: string;
  cedula?: string | null;
  sex?: string | null;
  personal_email?: string | null;
  phone?: string | null;
  landline?: string | null;
  semester?: number | null;
  career: string;
  faculty: string;
  /** Estado visible del compañero/a. */
  signed?: boolean;
  data_complete?: boolean;
  /** Subió su propio formato escaneado. */
  scanned?: boolean;
};

export type PatEvent = {
  id: number;
  registration_id: number;
  type: string;
  detail: string | null;
  created_at: string;
  actor_name: string | null;
  title?: string;
};

export type Requirement = { key: string; label: string; done: boolean };
export type ScanMeta = { file_name: string; size_bytes: number; uploaded_at: string; uploader_name: string | null };

export type Tribunal = {
  id: number;
  registration_id: number;
  defense_date: string;
  defense_time: string;
  place: string;
  tutor: string;
  president: string;
  member_one: string;
  member_two: string;
  student_name: string;
  cedula: string | null;
  career: string;
  title: string;
};

export type StudentPat =
  | { registration: null; tribunal: null }
  | {
      registration: Registration;
      members: Member[];
      membership: { role: "LEADER" | "MEMBER"; status: "INVITED" | "ACCEPTED" | "DECLINED" };
      scan: ScanMeta | null;
      events: PatEvent[];
      requirements: Requirement[];
      tribunal: Tribunal | null;
      me: { studentId: number };
      editable: boolean;
      canSubmit: boolean;
    };

export type PatDetail = {
  registration: Registration;
  members: Member[];
  scan: ScanMeta | null;
  /** Un escaneado por integrante. */
  scans?: (ScanMeta & { student_id: number })[];
  events: PatEvent[];
  requirements: Requirement[];
  /** Ayudas para revisar (solo secretaría; versiones anteriores del servidor no lo envían). */
  insights?: ReviewInsights;
};

export type ReviewInsights = {
  checklist: { key: string; label: string; state: "ok" | "warning" | "error"; detail?: string }[];
  resubmission: { returnedAt: string; observations: string | null; changes: string[] } | null;
  /** «same»: mismo propósito para la misma institución; «similar»: parecido (otra institución). */
  similar: {
    id: number;
    title: string;
    status: PatStatus;
    statusLabel: string;
    members: string;
    level: "same" | "similar";
    similarity: number;
    reasons: string[];
    /** Si la IA (opcional, se activa en Administración) confirmó o descartó el parecido. */
    source?: "algorithm" | "ai";
    aiReason?: string | null;
  }[];
  nextPendingId: number | null;
};

export type Catalog = {
  approvalOptions: string[];
  /** Docentes del catálogo (versiones anteriores del servidor no lo envían). */
  teachers?: { name: string; title: string | null }[];
  modalities: string[];
  articulations: { value: string; label: string }[];
  researchLines: string[];
  academicPeriods?: string[];
  levels: string[];
  parallels: string[];
  maritalStatuses: string[];
  disabilityTypes: string[];
  provinces: string[];
};

/** Tema aprobado sin convocatoria publicada (con su borrador, si secretaría ya empezó a armarlo). */
export type Candidate = {
  registration_id: number;
  student_name: string;
  cedula: string | null;
  career: string;
  title: string;
  requested_tutor: string | null;
  draft_id?: number | null;
  defense_date?: string | null;
  defense_time?: string | null;
  place?: string | null;
  tutor?: string | null;
  president?: string | null;
  member_one?: string | null;
  member_two?: string | null;
};

export type StaffSummary = {
  counts: Record<PatStatus, number>;
  waitingTribunal: number;
  pending: Registration[];
  upcoming: Tribunal[];
  activity: (PatEvent & { title: string })[];
};

/** «Mi defensa» (GET /api/v1/defense). */
export type StudentDefense = {
  stage: "NO_PROFILE" | "NO_REGISTRATION" | "IN_PROGRESS" | "WAITING_TRIBUNAL" | "SCHEDULED" | "DONE";
  registration: {
    id: number;
    title: string;
    status: string;
    option: string;
    modality: string | null;
    career: string;
    partner: string | null;
  } | null;
  defense: {
    date: string;
    time: string;
    endTime: string;
    startsAt: string;
    place: string;
    people: { role: string; duty: string; name: string; title: string | null }[];
    change: { before: { date: string; time: string; place: string }; changedAt: string } | null;
    links: { download: string; subscribe: string | null; google: string; outlook: string; maps: string };
  } | null;
  journey: { key: string; label: string; at: string | null; past: boolean }[];
  /** Resultados de sus defensas, del más antiguo al más reciente. */
  results?: {
    id: number;
    attempt: number;
    attemptLabel: string;
    date: string;
    outcome: "APPROVED" | "FAILED" | "ABSENT" | "WITHDRAWN";
    outcomeLabel: string;
    written: number | null;
    oral: number | null;
    final: number | null;
    writtenWeight: number;
    actaNumber: string | null;
    actaUrl: string | null;
  }[];
  standing?: { kind: "PENDING" | "RETRY" | "APPROVED" | "FAILED_FINAL" | "WITHDRAWN"; passGrade: number; maxAttempts: number } | null;
};
