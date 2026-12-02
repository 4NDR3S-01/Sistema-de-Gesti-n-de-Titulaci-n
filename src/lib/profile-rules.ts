import { levelForSemester } from "@/lib/pat-defaults";
import type { PatExtraData } from "@/lib/pat-options";

/** Datos del formato que llena el propio estudiante en «Mis datos». */
export type StudentPersonalData = Omit<PatExtraData, "level" | "parallel" | "academicPeriod">;

/** Lo que el perfil necesita para el formato PAT-04-F-002. */
export type ProfileLike = {
  cedula: string | null;
  name: string;
  lastname: string;
  semester: number | null;
  parallel: string | null;
  academic_period: string | null;
  sex: string | null;
  personal_email: string | null;
  phone: string | null;
  address: string | null;
  personal_data: StudentPersonalData | null;
};

export type ProfileSection = {
  key: "identificacion" | "academico" | "personal" | "contacto" | "residencia" | "inclusion";
  label: string;
  done: boolean;
  /** Quién puede completarla: el estudiante en «Mis datos» o secretaría en su ficha. */
  ownedBy: "student" | "secretaria";
};

const filled = (value: unknown) => typeof value === "string" ? value.trim() !== "" : value !== null && value !== undefined;

/** Secciones del perfil, en el orden en que se muestran. */
export function profileSections(p: ProfileLike): ProfileSection[] {
  const data = p.personal_data ?? {};
  return [
    { key: "identificacion", label: "Identificación", ownedBy: "secretaria", done: [p.cedula, p.name, p.lastname].every(filled) },
    {
      key: "academico",
      label: "Datos académicos",
      ownedBy: "secretaria",
      done: Boolean(levelForSemester(p.semester)) && filled(p.parallel) && filled(p.academic_period),
    },
    {
      key: "personal",
      label: "Datos personales",
      ownedBy: "student",
      done: [p.sex, data.birthDate, data.nationality, data.maritalStatus].every(filled),
    },
    { key: "contacto", label: "Contacto", ownedBy: "student", done: [p.personal_email, p.phone, p.address].every(filled) },
    { key: "residencia", label: "Residencia", ownedBy: "student", done: [data.province, data.canton].every(filled) },
    { key: "inclusion", label: "Discapacidad y NEE", ownedBy: "student", done: typeof data.hasNee === "boolean" },
  ];
}

export const profileComplete = (p: ProfileLike) => profileSections(p).every((section) => section.done);

/** Datos informativos del formato tal como están hoy en el perfil. */
export function formatDataFor(p: ProfileLike): PatExtraData {
  return {
    ...(p.personal_data ?? {}),
    level: levelForSemester(p.semester),
    parallel: p.parallel ?? undefined,
    academicPeriod: p.academic_period ?? undefined,
  };
}

/** ¿Dicen lo mismo los dos juegos de datos del formato? (ignora campos vacíos y el orden). */
export function samePersonalData(a: StudentPersonalData | null | undefined, b: StudentPersonalData | null | undefined): boolean {
  const canon = (data: StudentPersonalData | null | undefined) =>
    JSON.stringify(
      Object.entries(data ?? {})
        .filter(([key, value]) => key !== "hasDisability" && value !== undefined && value !== null && value !== "")
        .sort(([x], [y]) => x.localeCompare(y)),
    );
  return canon(a) === canon(b);
}
