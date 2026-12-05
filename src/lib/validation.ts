import { z } from "zod";
import { passwordIssues } from "@/lib/password-policy.mjs";
import type { ArticulationDetails, ArticulationKey } from "@/lib/pat-options";
import { formResult, type FormState } from "@/lib/form-state";
import {
  ageFrom,
  disabilityTypes,
  ecuadorProvinces,
  maritalStatuses,
  patApprovalOptions,
  patArticulations,
  patLevels,
  patModalities,
  ACADEMIC_PERIOD_PATTERN,
  COMPLEXIVO_OPTION,
  isComplexivo,
  patParallels,
  patResearchLines,
  countWords,
  PROPOSAL_MAX_WORDS,
  TITLE_MAX_WORDS,
} from "@/lib/pat-options";
import { ALLOWED_EMAIL_DOMAINS, emailDomain, STUDENT_EMAIL_DOMAIN } from "@/lib/institution";

/** Valida una cédula ecuatoriana (provincia, tercer dígito y dígito verificador). */
export function isValidCedula(value: string): boolean {
  if (!/^\d{10}$/.test(value)) return false;
  const province = Number(value.slice(0, 2));
  if (!((province >= 1 && province <= 24) || province === 30)) return false;
  if (Number(value[2]) >= 6) return false;

  const sum = value
    .slice(0, 9)
    .split("")
    .reduce((total, digit, index) => {
      let product = Number(digit) * (index % 2 === 0 ? 2 : 1);
      if (product > 9) product -= 9;
      return total + product;
    }, 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(value[9]);
}

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const personName = (label: string) =>
  z
    .string({ required_error: `Ingresa ${label}.` })
    .trim()
    .min(2, `${label[0].toUpperCase()}${label.slice(1)} debe tener al menos 2 caracteres.`)
    .max(100, `${label[0].toUpperCase()}${label.slice(1)} no puede superar 100 caracteres.`)
    .regex(/^[\p{L}\s'.-]+$/u, `${label[0].toUpperCase()}${label.slice(1)} solo puede contener letras.`);

export const emailField = z
  .string({ required_error: "Ingresa el correo institucional." })
  .trim()
  .toLowerCase()
  .max(150, "El correo no puede superar 150 caracteres.")
  .email("Ingresa un correo válido.");

/** Correo institucional de estudiante (live.uleam.edu.ec). */
const studentEmailField = emailField.refine(
  (value) => emailDomain(value) === STUDENT_EMAIL_DOMAIN,
  `El correo del estudiante debe terminar en @${STUDENT_EMAIL_DOMAIN}.`,
);

const staffDomains = ALLOWED_EMAIL_DOMAINS.filter((domain) => domain !== STUDENT_EMAIL_DOMAIN);

/** Correo institucional del personal (uleam.edu.ec). */
const staffEmailField = emailField.refine(
  (value) => staffDomains.includes(emailDomain(value)),
  `El correo del personal debe ser institucional (@${staffDomains.join(", @")}).`,
);

const phoneField = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .regex(/^09\d{8}$/, "El celular debe tener 10 dígitos y empezar con 09.")
    .optional(),
);

const mobileRequired = z
  .string({ required_error: "Ingresa el celular." })
  .trim()
  .regex(/^09\d{8}$/, "El celular debe tener 10 dígitos y empezar con 09.");

const sexField = z.enum(["MASCULINO", "FEMENINO"], {
  errorMap: () => ({ message: "Selecciona el sexo." }),
});

const personalEmailField = z
  .string({ required_error: "Ingresa el correo personal." })
  .trim()
  .toLowerCase()
  .max(150, "El correo no puede superar 150 caracteres.")
  .email("Ingresa un correo personal válido.");

const addressField = z
  .string({ required_error: "Ingresa el domicilio." })
  .trim()
  .min(5, "El domicilio debe tener al menos 5 caracteres.")
  .max(200, "El domicilio no puede superar 200 caracteres.");

const landlineField = z
  .string({ required_error: "Ingresa el teléfono." })
  .trim()
  .regex(/^\d{7,10}$/, "El teléfono debe tener entre 7 y 10 dígitos, sin espacios.");

const curriculumChangesField = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number({ invalid_type_error: "Ingresa un número válido." })
    .int("Ingresa un número entero.")
    .min(0, "El número de cambio de malla no puede ser negativo.")
    .max(20, "El número de cambio de malla no puede superar 20.")
    .optional(),
);

/** Campo obligatorio: un texto vacío cuenta como faltante y muestra su `required_error`. */
const required = <T extends z.ZodTypeAny>(field: T) => z.preprocess(emptyToUndefined, field);

/** Campos del formulario institucional; en el registro por secretaría son opcionales. */
const optional = <T extends z.ZodTypeAny>(field: T) =>
  z.preprocess(emptyToUndefined, field.optional());

const passwordField = z.string().superRefine((value, ctx) => {
  for (const issue of passwordIssues(value)) {
    ctx.addIssue({ code: "custom", message: `Requisito pendiente: ${issue}.` });
  }
});

const idField = (message: string) =>
  z.coerce.number({ invalid_type_error: message }).int(message).positive(message);

export const studentStaffSchema = z.object({
  name: personName("los nombres"),
  lastname: personName("los apellidos"),
  email: studentEmailField,
  cedula: z
    .string({ required_error: "Ingresa la cédula." })
    .trim()
    .refine(isValidCedula, "La cédula no es válida."),
  careerId: idField("Selecciona una carrera."),
  semester: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: "Selecciona un semestre válido." })
      .int()
      .min(1, "El semestre debe estar entre 1 y 12.")
      .max(12, "El semestre debe estar entre 1 y 12.")
      .optional(),
  ),
  phone: phoneField,
  sex: optional(sexField),
  personalEmail: optional(personalEmailField),
  address: optional(addressField),
  landline: optional(landlineField),
  curriculumChanges: curriculumChangesField,
  // Datos académicos del formato PAT que registra secretaría.
  parallel: optional(z.enum(patParallels, { errorMap: () => ({ message: "Selecciona un paralelo válido." }) })),
  academicPeriod: optional(z.string().regex(ACADEMIC_PERIOD_PATTERN, "Selecciona un periodo académico válido.")),
  enrollmentYear: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: "Ingresa un año válido." })
      .int("Ingresa un año válido.")
      .min(1990, "El año de ingreso no puede ser anterior a 1990.")
      .max(new Date().getFullYear(), "El año de ingreso no puede ser futuro.")
      .optional(),
  ),
});

export const studentCreateSchema = studentStaffSchema.extend({
  password: passwordField,
});

/**
 * Datos que el estudiante actualiza por sí mismo (formulario institucional).
 * Todos son obligatorios salvo el teléfono convencional (muchos no tienen) y el
 * número de cambio de malla; carrera, facultad,
 * semestre y año de ingreso los gestiona secretaría.
 */
export const studentSelfSchema = z.object({
  // Cédula, nombres y apellidos los registra secretaría: si llegan, se ignoran.
  sex: required(sexField),
  personalEmail: required(personalEmailField),
  address: required(addressField),
  landline: optional(landlineField),
  phone: required(mobileRequired),
  curriculumChanges: curriculumChangesField,
});

const staffRoleField = z.enum(["ADMIN", "SECRETARY"], {
  errorMap: () => ({ message: "Selecciona un rol válido." }),
});

export const userCreateSchema = z.object({
  name: personName("los nombres"),
  lastname: personName("los apellidos"),
  email: staffEmailField,
  role: staffRoleField,
  password: passwordField,
});

export const userUpdateSchema = z.object({
  name: personName("los nombres"),
  lastname: personName("los apellidos"),
  email: emailField,
  role: z.preprocess(emptyToUndefined, staffRoleField.optional()),
  password: z.preprocess(emptyToUndefined, passwordField.optional()),
});

export const facultySchema = z.object({
  name: z
    .string({ required_error: "Ingresa el nombre de la facultad." })
    .trim()
    .min(3, "El nombre debe tener al menos 3 caracteres.")
    .max(150, "El nombre no puede superar 150 caracteres."),
});

export const careerSchema = z.object({
  name: z
    .string({ required_error: "Ingresa el nombre de la carrera." })
    .trim()
    .min(3, "El nombre debe tener al menos 3 caracteres.")
    .max(150, "El nombre no puede superar 150 caracteres."),
  facultyId: idField("Selecciona una facultad."),
});

/** Valores enviados (sin contraseñas) para volver a llenar el formulario tras un error. */
export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$") && key !== "password") {
      values[key] = key in values ? `${values[key]},${value}` : value;
    }
  }
  return values;
}

export function validationError(
  formData: FormData,
  errors: Record<string, string[] | undefined>,
): FormState {
  return formResult({
    status: "error",
    message: "Revisa los campos marcados.",
    errors,
    values: formValues(formData),
  });
}

const optionalText = (max: number, label: string) =>
  z.preprocess(
    emptyToUndefined,
    z.string().trim().max(max, `${label} no puede superar ${max} caracteres.`).optional(),
  );

/** Casilla o interruptor: acepta "on", "true", true. */
const flag = z.preprocess((value) => value === true || value === "on" || value === "true", z.boolean());

const oneOf = <T extends readonly [string, ...string[]]>(values: T, message: string) =>
  z.preprocess(emptyToUndefined, z.enum(values, { errorMap: () => ({ message }) }));

/** Datos del formato que llena el propio estudiante (en «Mis datos»). */
const personalShape = {
  birthDate: z.preprocess(
    emptyToUndefined,
    z
      .string({ required_error: "Ingresa tu fecha de nacimiento." })
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresa una fecha válida.")
      .refine((value) => {
        const age = ageFrom(value);
        return age !== null && age >= 16 && age <= 90;
      }, "Revisa la fecha de nacimiento."),
  ),
  nationality: z.preprocess(
    emptyToUndefined,
    z
      .string({ required_error: "Ingresa tu nacionalidad." })
      .trim()
      .min(3, "Ingresa tu nacionalidad.")
      .max(60, "La nacionalidad no puede superar 60 caracteres."),
  ),
  maritalStatus: oneOf(maritalStatuses, "Selecciona tu estado civil."),
  province: oneOf(ecuadorProvinces, "Selecciona tu provincia de residencia."),
  canton: z.preprocess(
    emptyToUndefined,
    z
      .string({ required_error: "Ingresa tu cantón de residencia." })
      .trim()
      .min(3, "Ingresa tu cantón de residencia.")
      .max(80, "El cantón no puede superar 80 caracteres."),
  ),
  parish: optionalText(80, "La parroquia"),
  hasDisability: flag,
  disabilities: z
    .array(
      z.object({
        type: z.enum(disabilityTypes, { errorMap: () => ({ message: "Selecciona un tipo válido." }) }),
        degree: z.coerce
          .number({ invalid_type_error: "Ingresa un porcentaje válido." })
          .int("Ingresa un porcentaje entero.")
          .min(1, "El grado debe estar entre 1 y 100.")
          .max(100, "El grado debe estar entre 1 y 100."),
      }),
    )
    .default([]),
  hasNee: z.preprocess(
    (value) =>
      value === true || value === "true" || value === "on"
        ? true
        : value === false || value === "false"
          ? false
          : undefined,
    z.boolean({ required_error: "Responde si posees NEE." }),
  ),
  neeDetail: optionalText(200, "La descripción de las NEE"),
};

type PersonalShape = z.infer<z.ZodObject<typeof personalShape>>;

const refinePersonal = (data: PersonalShape, ctx: z.RefinementCtx) => {
  if (data.hasDisability) {
    if (!data.disabilities.length) {
      ctx.addIssue({ code: "custom", path: ["disabilities"], message: "Marca al menos un tipo de discapacidad con su grado." });
    }
    const types = data.disabilities.map((item) => item.type);
    if (new Set(types).size !== types.length) {
      ctx.addIssue({ code: "custom", path: ["disabilities"], message: "Cada tipo de discapacidad se marca una sola vez." });
    }
  }
  if (data.hasNee && (!data.neeDetail || data.neeDetail.length < 3)) {
    ctx.addIssue({ code: "custom", path: ["neeDetail"], message: "Indica cuál o cuáles NEE posees." });
  }

};

const cleanPersonal = <T extends PersonalShape>(data: T) => ({
  ...data,
  disabilities: data.hasDisability ? data.disabilities : [],
  neeDetail: data.hasNee ? data.neeDetail : undefined,
});

/** Datos informativos completos de un integrante (versiones anteriores de la app los envían juntos). */
export const patPersonalSchema = z
  .object({
    // Opcional en el servidor para no rechazar versiones anteriores de la app; la web lo pide.
    academicPeriod: z.preprocess(
      emptyToUndefined,
      z.string().regex(ACADEMIC_PERIOD_PATTERN, "Selecciona el periodo académico.").optional(),
    ),
    level: oneOf(patLevels, "Selecciona tu nivel."),
    parallel: oneOf(patParallels, "Selecciona tu paralelo."),
    ...personalShape,
  })
  .superRefine(refinePersonal)
  .transform(cleanPersonal);

/** Lo que el estudiante guarda en «Mis datos»: nivel, paralelo y periodo los registra secretaría. */
export const studentPersonalSchema = z.object(personalShape).superRefine(refinePersonal).transform(cleanPersonal);

export type StudentPersonalInput = z.infer<typeof studentPersonalSchema>;

export type PatPersonalInput = z.infer<typeof patPersonalSchema>;

const articulationText = optionalText(200, "La articulación");
const articulationKeys = patArticulations.map((option) => option.value) as [ArticulationKey, ...ArticulationKey[]];

/** Propuesta compartida por los integrantes (formato PAT-04-F-002 V3). */
export const patProposalSchema = z
  .object({
    approvalOption: oneOf(patApprovalOptions, "Selecciona la opción de aprobación previo a titulación."),
    modality: z.preprocess(emptyToUndefined, z.enum(patModalities, { errorMap: () => ({ message: "Selecciona la modalidad." }) }).optional()),
    participationType: oneOf(["INDIVIDUAL", "GRUPAL"] as const, "Selecciona el mecanismo de desarrollo y presentación."),
    requestedTutor: optionalText(150, "El nombre del tutor/a"),
    requestedTutorTitle: optionalText(200, "El título del docente"),
    // Obligatorios salvo con el examen complexivo (se comprueba abajo).
    title: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .min(15, "El título debe tener al menos 15 caracteres.")
        .max(255, "El título no puede superar 255 caracteres.")
        .refine((value) => countWords(value) <= TITLE_MAX_WORDS, `El título no puede superar ${TITLE_MAX_WORDS} palabras.`)
        .optional(),
    ),
    proposal: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .refine(
          (value) => countWords(value) <= PROPOSAL_MAX_WORDS,
          (value) => ({
            message: `La propuesta no puede superar ${PROPOSAL_MAX_WORDS.toLocaleString("es-EC")} palabras (lleva ${countWords(value).toLocaleString("es-EC")}).`,
          }),
        )
        .optional(),
    ),
    researchLine: z.preprocess(
      emptyToUndefined,
      z.enum(patResearchLines, { errorMap: () => ({ message: "Selecciona la línea de investigación." }) }).optional(),
    ),
    // El formulario web y la app envían la opción marcada; el detalle se guarda como selección.
    articulationType: z.preprocess(
      emptyToUndefined,
      z.enum(articulationKeys, { errorMap: () => ({ message: "Selecciona una opción de articulación válida." }) }).optional(),
    ),
    // La app y la API también pueden enviar el objeto completo.
    articulationDetails: z
      .object({ investigacion: articulationText, vinculacion: articulationText, docencia: articulationText })
      .default({}),
  })
  .superRefine((data, ctx) => {
    // El examen complexivo no lleva tema ni propuesta y es individual.
    if (isComplexivo(data.approvalOption)) {
      if (data.participationType === "GRUPAL") {
        ctx.addIssue({ code: "custom", path: ["participationType"], message: "El examen complexivo es individual." });
      }
      return;
    }
    // TIC y Unidad de Titulación se llenan igual.
    if (!data.title) ctx.addIssue({ code: "custom", path: ["title"], message: "Ingresa el título del tema propuesto." });
    if (!data.proposal) {
      ctx.addIssue({ code: "custom", path: ["proposal"], message: "Escribe la propuesta del trabajo de titulación." });
    }
    if (!data.modality) ctx.addIssue({ code: "custom", path: ["modality"], message: "Selecciona la modalidad." });
    if (!data.articulationType && Object.values(data.articulationDetails).filter(Boolean).length > 1) {
      ctx.addIssue({
        code: "custom",
        path: ["articulationDetails"],
        message: "Selecciona solo una opción de articulación.",
      });
    }
  })
  .transform((data) => {
    if (isComplexivo(data.approvalOption)) {
      // El título de la base no admite vacío: guarda el nombre de la opción (el PDF no lo imprime).
      return {
        ...data,
        participationType: "INDIVIDUAL" as const,
        title: COMPLEXIVO_OPTION,
        modality: undefined,
        proposal: undefined,
        researchLine: undefined,
        requestedTutor: undefined,
        requestedTutorTitle: undefined,
        articulationType: undefined,
        articulationDetails: {} as ArticulationDetails,
      };
    }
    const title = data.title as string; // obligatorio fuera del complexivo (superRefine)
    const articulationDetails = data.articulationType
      ? ({ [data.articulationType]: "Sí" } as ArticulationDetails)
      : (Object.fromEntries(
          Object.entries(data.articulationDetails).filter(([, value]) => Boolean(value)),
        ) as ArticulationDetails);
    return { ...data, title, articulationDetails };
  });

export type PatProposalInput = z.infer<typeof patProposalSchema>;

/** Decisión de secretaría sobre un registro PAT 2. */
export const patReviewSchema = z
  .object({
    decision: z.enum(["APPROVED", "RETURNED"], {
      errorMap: () => ({ message: "Elige aprobar o devolver." }),
    }),
    observations: optionalText(2000, "Las observaciones"),
    /** Por qué se aprueba aunque ya hay un tema aprobado con el mismo propósito. */
    duplicateReason: optionalText(500, "La justificación"),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "RETURNED" && (!data.observations || data.observations.length < 10)) {
      ctx.addIssue({
        code: "custom",
        path: ["observations"],
        message: "Explica qué debe corregir el estudiante (mínimo 10 caracteres).",
      });
    }
  });

const memberName = (message: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string({ required_error: message })
      .trim()
      .min(5, "Ingresa nombres y apellidos completos.")
      .max(150, "El nombre no puede superar 150 caracteres."),
  );

/** Convocatoria y tribunal de defensa. */
/** ¿La fecha AAAA-MM-DD existe en el calendario? (31 de febrero no). */
const realDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

/** Fecha de hoy en Ecuador (AAAA-MM-DD), para no aceptar defensas en el pasado. */
const todayInEcuador = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());

const defenseDateField = z
  .string({ required_error: "Elige la fecha de la defensa." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha válida.")
  .refine(realDate, "Esa fecha no existe.")
  .refine((value) => value >= todayInEcuador(), "La fecha de la defensa no puede ser pasada.");

const defenseTimeField = z
  .string({ required_error: "Elige la hora de la defensa." })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Elige una hora válida.")
  .refine((value) => value.endsWith(":00"), "La defensa empieza en punto (por ejemplo, 09:00).");

const placeField = z
  .string({ required_error: "Ingresa el lugar." })
  .trim()
  .min(3, "Ingresa el lugar de la defensa.")
  .max(200, "El lugar no puede superar 200 caracteres.");

const tribunalFields = {
  registrationId: idField("Selecciona el estudiante."),
  defenseDate: z.preprocess(emptyToUndefined, defenseDateField),
  defenseTime: z.preprocess(emptyToUndefined, defenseTimeField),
  place: z.preprocess(emptyToUndefined, placeField),
  tutor: memberName("Elige el tutor/a."),
  president: memberName("Elige quién preside el tribunal."),
  memberOne: memberName("Elige el primer docente evaluador."),
  memberTwo: memberName("Elige el segundo docente evaluador."),
};

/** Tres personas distintas en el tribunal, y el tutor/a solo como observador/a. */
function distinctMembers(
  data: { tutor?: string; president?: string; memberOne?: string; memberTwo?: string },
  ctx: z.RefinementCtx,
) {
  const key = (value: string) => value.toLocaleLowerCase("es").trim().replace(/\s+/g, " ");
  const members = [
    ["president", data.president, "presidente/a"],
    ["memberOne", data.memberOne, "evaluador/a 1"],
    ["memberTwo", data.memberTwo, "evaluador/a 2"],
  ] as const;
  // Una persona, un solo rol: el mensaje dice quién se repite y dónde ya está.
  const seen = new Map<string, string>();
  for (const [field, name, label] of members) {
    if (!name) continue;
    const already = seen.get(key(name));
    if (already) {
      ctx.addIssue({ code: "custom", path: [field], message: `${name.trim()} ya está como ${already}: elige a otra persona.` });
    }
    seen.set(key(name), label);
    if (data.tutor && key(name) === key(data.tutor)) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: `${name.trim()} es el tutor/a: asiste como observador/a y no puede integrar el tribunal.`,
      });
    }
  }
}

const confirmation = z.literal("on", { errorMap: () => ({ message: "Confirma este requisito." }) });

/** Publicar la convocatoria: todo completo y los requisitos confirmados. */
export const tribunalSchema = z
  .object({ ...tribunalFields, confirmPresident: confirmation, confirmMembers: confirmation, confirmTutor: confirmation })
  .superRefine(distinctMembers);

/** Reprogramar una convocatoria publicada: todo completo (los requisitos ya se confirmaron). */
export const tribunalRescheduleSchema = z.object(tribunalFields).superRefine(distinctMembers);

const draftOptional = <T extends z.ZodTypeAny>(schema: T) => z.preprocess(emptyToUndefined, schema.optional());

/** Borrador: se guarda lo que haya, pero lo que se envía debe ser válido. */
export const tribunalDraftSchema = z
  .object({
    registrationId: idField("Selecciona el tema."),
    defenseDate: draftOptional(defenseDateField),
    defenseTime: draftOptional(defenseTimeField),
    place: draftOptional(placeField),
    tutor: draftOptional(z.string().trim().min(5, "Elige un docente del catálogo.")),
    president: draftOptional(z.string().trim().min(5, "Elige un docente del catálogo.")),
    memberOne: draftOptional(z.string().trim().min(5, "Elige un docente del catálogo.")),
    memberTwo: draftOptional(z.string().trim().min(5, "Elige un docente del catálogo.")),
  })
  .superRefine((data, ctx) => {
    distinctMembers(data, ctx);
    if (Boolean(data.defenseDate) !== Boolean(data.defenseTime)) {
      ctx.addIssue({ code: "custom", path: ["defenseTime"], message: "Elige la fecha y la hora juntas (toca una celda de la matriz)." });
    }
  });

/** Cambio de contraseña propio. */
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Ingresa tu contraseña actual."),
    newPassword: passwordField,
    confirmPassword: z.string(),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Las contraseñas no coinciden." });
    }
    if (data.currentPassword && data.newPassword === data.currentPassword) {
      ctx.addIssue({ code: "custom", path: ["newPassword"], message: "Debe ser distinta de la actual." });
    }
  });

/** Docente del catálogo: nombre con su grado (p. ej. «Ing. Ana Pérez») y título académico. */
export const teacherSchema = z.object({
  name: z.preprocess(
    emptyToUndefined,
    z
      .string({ required_error: "Ingresa el nombre del docente." })
      .trim()
      .min(5, "Ingresa nombres y apellidos del docente.")
      .max(150, "El nombre no puede superar 150 caracteres.")
      .transform((value) => value.replace(/\s+/g, " ")),
  ),
  title: z.preprocess(
    emptyToUndefined,
    z
      .string({ required_error: "Ingresa el título académico del docente." })
      .trim()
      .min(5, "Ingresa el título académico (p. ej. Magíster en Software).")
      .max(200, "El título no puede superar 200 caracteres."),
  ),
});

/** Correo opcional del docente: recibe sus convocatorias. */
export const teacherEmailSchema = z.preprocess(
  emptyToUndefined,
  z.string().trim().toLowerCase().email("Escribe un correo válido (o déjalo vacío).").max(150).optional(),
);

const isoDate = (label: string) =>
  z
    .string({ required_error: `Elige ${label}.` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `Elige ${label}.`)
    .refine((value) => !Number.isNaN(Date.parse(`${value}T12:00:00Z`)), "Esa fecha no existe.");

/** Permiso de un docente (vacaciones, licencia, comisión). */
export const absenceSchema = z
  .object({
    teacherId: z.coerce.number({ invalid_type_error: "Elige el docente." }).int().positive("Elige el docente."),
    from: isoDate("la fecha de inicio"),
    to: isoDate("la fecha de fin"),
    reason: z.string({ required_error: "Escribe el motivo." }).trim().min(3, "Escribe el motivo (p. ej. Vacaciones).").max(120),
  })
  .refine((value) => value.to >= value.from, { path: ["to"], message: "La fecha de fin no puede ser antes del inicio." });

/** Día sin actividad (feriado, evento institucional). */
export const closedDaySchema = z.object({
  date: isoDate("el día"),
  label: z.string({ required_error: "Escribe el motivo." }).trim().min(3, "Escribe el motivo (p. ej. Feriado).").max(120),
});

/** Motivo para deshacer una aprobación hecha por error. */
export const revertApprovalSchema = z.object({
  reason: z
    .string({ required_error: "Escribe el motivo." })
    .trim()
    .min(10, "Explica el motivo en al menos 10 caracteres.")
    .max(1000, "El motivo es demasiado largo."),
});

/** Contraseña temporal que secretaría o administración da a un estudiante. */
export const passwordResetSchema = z.object({ password: passwordField });
