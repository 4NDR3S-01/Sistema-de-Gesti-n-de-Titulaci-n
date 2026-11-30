/**
 * Conversión entre los datos del PAT V3 (listas, booleanos) y los valores planos
 * de los formularios de la app (todo texto).
 */
type Values = Record<string, string>;

export const articulationKeys = ["investigacion", "vinculacion", "docencia"] as const;

/** Palabras de un texto, separadas por espacios o saltos de línea. */
export const countWords = (text?: string | null) => (text ? text.trim().split(/\s+/).filter(Boolean).length : 0);

type Disability = { type: string; degree: number | string };

/** Datos informativos guardados (o sugeridos por el servidor) a valores del formulario. */
export function personalValues(extra: Record<string, unknown> | null | undefined): Values {
  const values: Values = {};
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (typeof value === "string" && value) values[key] = value;
  }
  const disabilities = Array.isArray(extra?.disabilities) ? (extra.disabilities as Disability[]) : [];
  if (disabilities.length) values.hasDisability = "true";
  else if (extra && "disabilities" in extra) values.hasDisability = "false";
  for (const item of disabilities) {
    values[`dsel_${item.type}`] = "1";
    values[`disability_${item.type}`] = String(item.degree);
  }
  if (typeof extra?.hasNee === "boolean") values.hasNee = String(extra.hasNee);
  return values;
}

/** Valores del formulario al JSON que espera /api/v1/pat/personal. */
export function personalPayload(values: Values, disabilityTypes: string[]) {
  const hasDisability = values.hasDisability === "true";
  const { hasNee, neeDetail, academicPeriod, level, parallel, birthDate, nationality, maritalStatus, province, canton, parish } = values;
  return {
    academicPeriod, level, parallel, birthDate, nationality, maritalStatus, province, canton, parish,
    hasDisability,
    disabilities: hasDisability
      ? disabilityTypes
          .filter((type) => values[`dsel_${type}`] === "1")
          .map((type) => ({ type, degree: values[`disability_${type}`] ?? "" }))
      : [],
    hasNee: hasNee === "true" ? true : hasNee === "false" ? false : undefined,
    neeDetail: hasNee === "true" ? neeDetail : undefined,
  };
}

/** Valores del formulario al JSON que espera /api/v1/pat/proposal. */
export function proposalPayload(values: Values) {
  const { approvalOption, modality, participationType, requestedTutor, requestedTutorTitle, title, proposal, researchLine } = values;
  const legacyType = articulationKeys.find((key) => values[`articulation_${key}`]);
  const articulationType = values.articulationType || legacyType || "";
  return {
    approvalOption, modality, participationType, requestedTutor, requestedTutorTitle, title, proposal, researchLine,
    articulationType,
    articulationDetails: articulationType ? { [articulationType]: "Sí" } : {},
  };
}

/** Registro guardado a valores del formulario de propuesta. */
export function proposalValues(r: {
  approval_option: string;
  modality: string | null;
  participation_type: string;
  requested_tutor: string | null;
  requested_tutor_title: string | null;
  title: string;
  problem: string | null;
  research_line: string | null;
  articulation_details: Partial<Record<string, string>> | null;
}): Values {
  const selected = articulationKeys.find((key) => r.articulation_details?.[key]) ?? "";
  return {
    approvalOption: r.approval_option,
    modality: r.modality ?? "",
    participationType: r.participation_type,
    requestedTutor: r.requested_tutor ?? "",
    requestedTutorTitle: r.requested_tutor_title ?? "",
    title: r.title,
    proposal: r.problem ?? "",
    researchLine: r.research_line ?? "",
    articulationType: selected,
  };
}
