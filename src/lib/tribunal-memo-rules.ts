/**
 * Reglas de los datos que se escriben a mano en la convocatoria a la defensa (memorándum Word).
 * Las usan el formulario (avisos al escribir) y el servidor (no genera un documento con datos malos).
 */

export type MemoInput = {
  number: string;
  memoDate: string;
  signerName: string;
  signerRole: string;
  signerCareer: string;
  preparedBy: string;
};

export type MemoInputKey = keyof MemoInput;
export type MemoErrors = Partial<Record<MemoInputKey, string>>;

export const emptyMemoInput: MemoInput = {
  number: "",
  memoDate: "",
  signerName: "",
  signerRole: "",
  signerCareer: "",
  preparedBy: "",
};

/** Qué va en cada campo, con el ejemplo del memorándum de la comisión. */
export const MEMO_FIELD_HELP: Record<MemoInputKey, { label: string; hint: string; example: string }> = {
  number: {
    label: "Nro. de memorándum",
    hint: "Código completo del memorándum: Uleam - facultad - dependencia - año - período - número.",
    example: "Uleam-FCVT-CA-2026-2-16",
  },
  memoDate: {
    label: "Fecha del memorándum",
    hint: "Día en que se emite la convocatoria (sale como «Manta, 11 de noviembre del 2026»). No puede ser posterior a la defensa.",
    example: "",
  },
  signerName: {
    label: "Nombre de quien firma",
    hint: "Elige al docente del catálogo: sale con su título y grado, como va sobre la firma.",
    example: "Ing. Paola Alcivar Vaca, Mg.",
  },
  signerRole: {
    label: "Cargo de quien firma",
    hint: "Elige el cargo que va debajo del nombre.",
    example: "Miembro de Comisión Académica",
  },
  signerCareer: {
    label: "Carrera(s) de quien firma",
    hint: "Elige una o varias carreras: salen unidas con guion.",
    example: "Carrera Agropecuaria-Agroindustria-Agronegocios",
  },
  preparedBy: {
    label: "Elaborado por",
    hint: "Nombre y apellido de quien redacta el memorándum (sale al pie, a la derecha).",
    example: "Diana Saltos",
  },
};

/** Cargos de quien firma la convocatoria (debajo del nombre). */
export const MEMO_ROLES = [
  "Miembro de Comisión Académica",
  "Presidente de Comisión Académica",
  "Presidenta de Comisión Académica",
  "Responsable de Titulación",
  "Coordinador de Carrera",
  "Coordinadora de Carrera",
  "Subdecano",
  "Subdecana",
  "Decano",
  "Decana",
] as const;

/** ["Agropecuaria", "Agronegocios"] → "Carrera Agropecuaria-Agronegocios". */
export function careerLine(careers: string[]): string {
  return careers.length ? `Carrera ${careers.join("-")}` : "";
}

/** Catálogos contra los que se revisa lo elegido (el servidor los lee de la base). */
export type MemoCatalogs = { signers: string[]; careers: string[] };

const LETTERS = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ";
/** Uleam-FCVT-CA-2026-2-16: siglas de la facultad y de la dependencia, año, período y número. */
const NUMBER = /^Uleam(-[A-ZÑ]{2,10}){1,3}-(\d{4})-([12])-(\d{1,4})$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Título abreviado (Ing., Lic., Econ., Dra., Abg., Mg., PhD.…) seguido de nombres y apellidos. */
const SIGNER = new RegExp(`^[${LETTERS}]{2,6}\\.\\s+[${LETTERS}]+(\\s+[${LETTERS}]+){1,5}(,?\\s+(Mg|Ph\\.?\\s?D|MSc|Msc|Dr|Dra)\\.?)?$`);
const ROLE = new RegExp(`^[${LETTERS}]+(\\s+[${LETTERS}]+){1,9}$`);
const CAREER = new RegExp(`^Carreras?\\s+[${LETTERS}]+(\\s+[${LETTERS}]+)*(\\s*-\\s*[${LETTERS}]+(\\s+[${LETTERS}]+)*)*$`);
const PERSON = new RegExp(`^[${LETTERS}]{2,}(\\s+[${LETTERS}]{2,}){1,4}$`);

const tidy = (value: string) => value.trim().replace(/\s+/g, " ");

const isRealDate = (iso: string) => {
  if (!ISO_DATE.test(iso)) return false;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso;
};

/** Quita espacios de más de lo escrito. */
export function normalizeMemoInput(input: MemoInput): MemoInput {
  return {
    number: tidy(input.number).replace(/\s*-\s*/g, "-"),
    memoDate: input.memoDate.trim(),
    signerName: tidy(input.signerName),
    signerRole: tidy(input.signerRole),
    signerCareer: tidy(input.signerCareer),
    preparedBy: tidy(input.preparedBy),
  };
}

/**
 * Errores de cada campo (vacío si todo está bien).
 * `defenseDate` (AAAA-MM-DD) es la fecha de la defensa: la convocatoria no puede ser posterior.
 */
export function validateMemoInput(raw: MemoInput, defenseDate: string | null, catalogs?: MemoCatalogs): MemoErrors {
  const input = normalizeMemoInput(raw);
  const errors: MemoErrors = {};
  const help = MEMO_FIELD_HELP;

  const number = NUMBER.exec(input.number);
  if (!input.number) errors.number = "Escribe el número del memorándum.";
  else if (!number) errors.number = `Usa el formato completo, por ejemplo «${help.number.example}».`;
  else if (isRealDate(input.memoDate) && number[2] !== input.memoDate.slice(0, 4)) {
    errors.number = `El año del número (${number[2]}) no coincide con el de la fecha del memorándum (${input.memoDate.slice(0, 4)}).`;
  }

  if (!input.memoDate) errors.memoDate = "Elige la fecha del memorándum.";
  else if (!isRealDate(input.memoDate)) errors.memoDate = "La fecha no es válida.";
  else if (defenseDate && input.memoDate > defenseDate) {
    errors.memoDate = "La convocatoria no puede tener fecha posterior a la defensa.";
  }

  if (!input.signerName) errors.signerName = "Elige a quien firma.";
  else if (!SIGNER.test(input.signerName)) {
    errors.signerName = `Pon el título abreviado, nombres y apellidos y grado, por ejemplo «${help.signerName.example}».`;
  }

  else if (catalogs && !catalogs.signers.includes(input.signerName)) {
    errors.signerName = "Elige a quien firma de la lista de docentes.";
  }

  if (!input.signerRole) errors.signerRole = "Elige el cargo de quien firma.";
  else if (!ROLE.test(input.signerRole)) errors.signerRole = `Solo letras, por ejemplo «${help.signerRole.example}».`;
  else if (/carrera/i.test(input.signerRole) && !(MEMO_ROLES as readonly string[]).includes(input.signerRole)) {
    errors.signerRole = "La carrera va en su propio campo, debajo.";
  } else if (catalogs && !(MEMO_ROLES as readonly string[]).includes(input.signerRole)) {
    errors.signerRole = "Elige el cargo de la lista.";
  }

  if (!input.signerCareer) errors.signerCareer = "Elige la carrera de quien firma.";
  else if (!CAREER.test(input.signerCareer)) {
    errors.signerCareer = `Empieza con «Carrera» y usa solo letras y guiones, por ejemplo «${help.signerCareer.example}».`;
  } else if (catalogs) {
    const chosen = input.signerCareer.replace(/^Carreras?\s+/, "").split(/\s*-\s*/);
    const unknown = chosen.filter((career) => !catalogs.careers.includes(career));
    if (unknown.length) errors.signerCareer = `No está en el catálogo de carreras: ${unknown.join(", ")}.`;
  }

  if (!input.preparedBy) errors.preparedBy = "Escribe quién elabora el memorándum.";
  else if (!PERSON.test(input.preparedBy)) {
    errors.preparedBy = `Nombre y apellido, solo letras y sin títulos, por ejemplo «${help.preparedBy.example}».`;
  }

  return errors;
}

/** Abreviatura del grado de cuarto nivel a partir del título del catálogo de docentes. */
export function degreeSuffix(title: string | null | undefined): string {
  const value = title?.trim() ?? "";
  if (!value) return "";
  if (/^(ph\.?\s?d|doctor|doctora|dr\.?|dra\.?)\b/i.test(value)) return "Ph.D.";
  if (/^(mag[ií]ster|m[aá]ster|magister|msc|m\.sc|mg)\b/i.test(value)) return "Mg.";
  // Ya viene abreviado (Mg., PhD., MSc.).
  return value.length <= 10 ? value : "";
}

/** "Ing. Aldo Mendoza González" + "Magíster en …" → "Ing. Aldo Mendoza González, Mg.". */
export function teacherLine(name: string, title: string | null | undefined): string {
  const suffix = degreeSuffix(title);
  const clean = name.trim().replace(/\s+/g, " ");
  return suffix && !clean.toLowerCase().endsWith(suffix.toLowerCase()) ? `${clean}, ${suffix}` : clean;
}

/** Uleam-FCVT-CA-2026-2-16 → Uleam-FCVT-CA-2026-2-17. */
export function nextMemoNumber(number: string): string {
  const match = /^(.*?)(\d+)$/.exec(number.trim());
  return match ? `${match[1]}${String(Number(match[2]) + 1).padStart(match[2].length, "0")}` : number;
}
