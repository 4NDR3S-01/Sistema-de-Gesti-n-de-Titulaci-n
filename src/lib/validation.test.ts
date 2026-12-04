import { describe, expect, it } from "vitest";
import { isValidCedula, passwordChangeSchema } from "@/lib/validation";

describe("isValidCedula", () => {
  it("acepta cédulas con dígito verificador correcto", () => {
    expect(isValidCedula("1710034065")).toBe(true);
    expect(isValidCedula("1301234561")).toBe(true);
  });

  it("rechaza dígito verificador, provincia o formato inválidos", () => {
    expect(isValidCedula("1710034064")).toBe(false);
    expect(isValidCedula("9910034065")).toBe(false);
    expect(isValidCedula("17100340")).toBe(false);
    expect(isValidCedula("17A0034065")).toBe(false);
  });
});

describe("passwordChangeSchema", () => {
  const base = { currentPassword: "anterior1", newPassword: "Nueva2024!", confirmPassword: "Nueva2024!" };

  it("acepta un cambio válido", () => {
    expect(passwordChangeSchema.safeParse(base).success).toBe(true);
    const maxLength = `Aa1!${"á".repeat(10)}🙂`;
    expect(passwordChangeSchema.safeParse({ ...base, newPassword: maxLength, confirmPassword: maxLength }).success).toBe(true);
  });

  it.each([
    ["Aa1!", "Al menos 8 caracteres"],
    ["nueva2024!", "Una letra mayúscula"],
    ["NUEVA2024!", "Una letra minúscula"],
    ["NuevaClave!", "Un número"],
    ["Nueva2024", "Un símbolo"],
    [`Aa1!${"á".repeat(12)}`, "Máximo 15 caracteres"],
  ])("rechaza %s con el mensaje correspondiente", (password, message) => {
    const result = passwordChangeSchema.safeParse({ ...base, newPassword: password, confirmPassword: password });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.newPassword?.[0]).toContain(message);
  });

  it("exige que la confirmación coincida y que sea distinta de la actual", () => {
    expect(passwordChangeSchema.safeParse({ ...base, confirmPassword: "otra2024" }).success).toBe(false);
    expect(
      passwordChangeSchema.safeParse({
        currentPassword: "Igual2024!",
        newPassword: "Igual2024!",
        confirmPassword: "Igual2024!",
      }).success,
    ).toBe(false);
  });
});

import { patPersonalSchema, patProposalSchema } from "@/lib/validation";

const words = (n: number) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(" ");

const ticProposal = (overrides: Record<string, unknown> = {}) => ({
  approvalOption: "Trabajo de Integración Curricular",
  modality: "Sistematización de experiencias",
  participationType: "INDIVIDUAL",
  title: "Sistema web para la gestión de titulación",
  proposal: words(800),
  researchLine: "Tecnologías de la Información y las Comunicaciones (TICs)",
  articulationDetails: { investigacion: "Proyecto TIC 2026" },
  ...overrides,
});

describe("patProposalSchema con examen complexivo", () => {
  const complexivo = { approvalOption: "Examen de carácter complexivo", participationType: "INDIVIDUAL" };

  it("acepta el complexivo sin tema ni propuesta y descarta lo que no aplica", () => {
    const result = patProposalSchema.safeParse({ ...complexivo, modality: "Artículo científico", proposal: "algo" });
    expect(result.success).toBe(true);
    expect(result.data?.title).toBe("Examen de carácter complexivo");
    expect(result.data?.modality).toBeUndefined();
    expect(result.data?.proposal).toBeUndefined();
    expect(result.data?.articulationDetails).toEqual({});
  });

  it("rechaza el complexivo en pareja", () => {
    const result = patProposalSchema.safeParse({ ...complexivo, participationType: "GRUPAL" });
    expect(result.error?.flatten().fieldErrors.participationType?.[0]).toContain("individual");
  });

  it("la opción de la carrera sigue exigiendo tema, modalidad y propuesta", () => {
    const errors = patProposalSchema
      .safeParse({ approvalOption: "Unidad de Titulación", participationType: "INDIVIDUAL" })
      .error?.flatten().fieldErrors;
    expect(errors?.title).toBeDefined();
    expect(errors?.modality).toBeDefined();
    expect(errors?.proposal).toBeDefined();
  });
});

describe("patProposalSchema V3", () => {
  it("acepta una propuesta TIC de 800 palabras", () => {
    expect(patProposalSchema.safeParse(ticProposal()).success).toBe(true);
  });

  it("800 palabras es solo una sugerencia: acepta menos, pero no más de 1.200", () => {
    expect(patProposalSchema.safeParse(ticProposal({ proposal: words(50) })).success).toBe(true);
    expect(patProposalSchema.safeParse(ticProposal({ proposal: words(1200) })).success).toBe(true);
    const over = patProposalSchema.safeParse(ticProposal({ proposal: words(1201) }));
    expect(over.error?.flatten().fieldErrors.proposal?.[0]).toContain("1.200");
  });

  it("rechaza una propuesta vacía", () => {
    const result = patProposalSchema.safeParse(ticProposal({ proposal: "   " }));
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.proposal?.[0]).toContain("propuesta");
  });

  it("acepta un título de hasta 25 palabras y rechaza uno de 26", () => {
    const short = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`).join(" ");
    expect(patProposalSchema.safeParse(ticProposal({ title: `Tema ${short(24)}` })).success).toBe(true);
    const result = patProposalSchema.safeParse(ticProposal({ title: `Tema ${short(25)}` }));
    expect(result.error?.flatten().fieldErrors.title?.[0]).toContain("25");
  });

  it("la línea de investigación es opcional, pero debe ser una del formato", () => {
    expect(patProposalSchema.safeParse(ticProposal({ researchLine: "" })).success).toBe(true);
    expect(patProposalSchema.safeParse(ticProposal({ researchLine: "Otra línea" })).success).toBe(false);
  });

  it("la Unidad de Titulación exige modalidad y propuesta, sin límite de palabras", () => {
    const withoutModality = patProposalSchema.safeParse(
      ticProposal({ approvalOption: "Unidad de Titulación", modality: "", researchLine: "" }),
    );
    expect(withoutModality.error?.flatten().fieldErrors.modality).toBeDefined();
    expect(
      patProposalSchema.safeParse(
        ticProposal({ approvalOption: "Unidad de Titulación", proposal: "" }),
      ).success,
    ).toBe(false);
    expect(
      patProposalSchema.safeParse(
        ticProposal({ approvalOption: "Unidad de Titulación", proposal: "corto", researchLine: "" }),
      ).success,
    ).toBe(true);
  });

  it("la Unidad de Titulación completa se acepta con sus articulaciones", () => {
    const result = patProposalSchema.safeParse(ticProposal({ approvalOption: "Unidad de Titulación" }));
    expect(result.success).toBe(true);
    expect(result.data?.articulationDetails).toEqual({ investigacion: "Proyecto TIC 2026" });
  });

  it("rechaza opciones de aprobación antiguas", () => {
    expect(patProposalSchema.safeParse(ticProposal({ approvalOption: "NA" })).success).toBe(false);
  });

  it("omite articulaciones vacías", () => {
    const result = patProposalSchema.safeParse(ticProposal({ articulationDetails: { investigacion: "  ", docencia: "Asignatura X" } }));
    expect(result.data?.articulationDetails).toEqual({ docencia: "Asignatura X" });
  });

  it("rechaza más de una articulación", () => {
    const result = patProposalSchema.safeParse(
      ticProposal({ articulationDetails: { investigacion: "Proyecto A", docencia: "Asignatura X" } }),
    );
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.articulationDetails?.[0]).toContain("solo una");
  });

  it("acepta la articulación marcada y guarda la selección", () => {
    const result = patProposalSchema.safeParse(
      ticProposal({
        articulationType: "vinculacion",
        articulationDetails: {},
      }),
    );
    expect(result.success).toBe(true);
    expect(result.data?.articulationDetails).toEqual({ vinculacion: "Sí" });
  });

  it("la opción marcada reemplaza cualquier detalle anterior", () => {
    const result = patProposalSchema.safeParse(
      ticProposal({
        articulationType: "docencia",
        articulationDetails: { investigacion: "Proyecto anterior" },
      }),
    );
    expect(result.success).toBe(true);
    expect(result.data?.articulationDetails).toEqual({ docencia: "Sí" });
  });
});

const personal = (overrides: Record<string, unknown> = {}) => ({
  level: "Octavo",
  parallel: "A",
  birthDate: "2000-05-10",
  nationality: "Ecuatoriana",
  maritalStatus: "Soltero/a",
  province: "Manabí",
  canton: "Manta",
  hasDisability: false,
  disabilities: [],
  hasNee: false,
  ...overrides,
});

describe("patPersonalSchema V3", () => {
  it("acepta datos sin discapacidad ni NEE", () => {
    expect(patPersonalSchema.safeParse(personal()).success).toBe(true);
  });

  it("con discapacidad exige al menos un tipo", () => {
    const result = patPersonalSchema.safeParse(personal({ hasDisability: true }));
    expect(result.error?.flatten().fieldErrors.disabilities).toBeDefined();
  });

  it("rechaza un grado fuera de 1-100", () => {
    const result = patPersonalSchema.safeParse(personal({ hasDisability: true, disabilities: [{ type: "Visual", degree: 0 }] }));
    expect(result.success).toBe(false);
  });

  it("acepta varios tipos con su grado", () => {
    const result = patPersonalSchema.safeParse(
      personal({ hasDisability: true, disabilities: [{ type: "Visual", degree: 30 }, { type: "Física", degree: 40 }] }),
    );
    expect(result.data?.disabilities).toHaveLength(2);
  });

  it("sin discapacidad descarta los tipos enviados", () => {
    const result = patPersonalSchema.safeParse(personal({ disabilities: [{ type: "Visual", degree: 30 }] }));
    expect(result.data?.disabilities).toEqual([]);
  });

  it("exige responder la pregunta de NEE", () => {
    const { hasNee: _omit, ...rest } = personal();
    void _omit;
    const result = patPersonalSchema.safeParse(rest);
    expect(result.error?.flatten().fieldErrors.hasNee).toBeDefined();
    expect(patPersonalSchema.safeParse(personal({ hasNee: "false" })).data?.hasNee).toBe(false);
  });

  it("con NEE exige indicar cuál", () => {
    const result = patPersonalSchema.safeParse(personal({ hasNee: true }));
    expect(result.error?.flatten().fieldErrors.neeDetail).toBeDefined();
  });
});

import { studentSelfSchema } from "@/lib/validation";

describe("studentSelfSchema", () => {
  const self = {
    cedula: "1311111114",
    name: "Ana Lucía",
    lastname: "Zambrano Loor",
    sex: "FEMENINO",
    personalEmail: "ana@example.com",
    address: "Barrio Jocay, Manta",
    phone: "0987654321",
  };

  it("el teléfono convencional es opcional", () => {
    expect(studentSelfSchema.safeParse(self).success).toBe(true);
  });

  it("ignora la cédula y los nombres: solo los cambia secretaría", () => {
    const result = studentSelfSchema.safeParse({ ...self, cedula: "0000000000", name: "Otro", lastname: "Nombre" });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("cedula");
    expect(result.data).not.toHaveProperty("name");
    expect(result.data).not.toHaveProperty("lastname");
  });

  it("el correo personal sigue siendo obligatorio", () => {
    const { personalEmail: _omit, ...rest } = self;
    void _omit;
    expect(studentSelfSchema.safeParse(rest).error?.flatten().fieldErrors.personalEmail).toBeDefined();
  });
});

import { studentPersonalSchema } from "@/lib/validation";

describe("studentPersonalSchema (Mis datos)", () => {
  const data = {
    birthDate: "2000-05-10",
    nationality: "Ecuatoriana",
    maritalStatus: "Soltero/a",
    province: "Manabí",
    canton: "Manta",
    hasNee: "false",
  };

  it("acepta los datos sin nivel, paralelo ni periodo y los descarta si llegan", () => {
    const result = studentPersonalSchema.safeParse({ ...data, level: "Octavo", parallel: "A", academicPeriod: "2026-1" });
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("level");
    expect(result.data).not.toHaveProperty("parallel");
    expect(result.data).not.toHaveProperty("academicPeriod");
    expect(result.data?.hasNee).toBe(false);
  });

  it("sigue pidiendo responder las NEE", () => {
    const { hasNee: _omit, ...rest } = data;
    void _omit;
    expect(studentPersonalSchema.safeParse(rest).error?.flatten().fieldErrors.hasNee).toBeDefined();
  });
});

import { tribunalDraftSchema, tribunalSchema } from "@/lib/validation";

describe("tribunalSchema: fecha y hora de la defensa", () => {
  const future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const tribunal = (overrides: Record<string, unknown> = {}) => ({
    registrationId: 1,
    defenseDate: future,
    defenseTime: "09:00",
    place: "Auditorio de la facultad",
    tutor: "Ing. Paola Vaca",
    president: "Dr. Luis Mero",
    memberOne: "Ing. Ana Loor",
    memberTwo: "Mg. Carlos Pin",
    confirmPresident: "on",
    confirmMembers: "on",
    confirmTutor: "on",
    ...overrides,
  });
  const errors = (overrides: Record<string, unknown>) => tribunalSchema.safeParse(tribunal(overrides)).error?.flatten().fieldErrors;

  it("acepta una defensa futura válida", () => {
    expect(tribunalSchema.safeParse(tribunal()).success).toBe(true);
  });

  it("rechaza fechas pasadas e imposibles", () => {
    expect(errors({ defenseDate: "2020-01-15" })?.defenseDate).toBeDefined();
    expect(errors({ defenseDate: "2027-02-31" })?.defenseDate).toBeDefined();
  });

  it("rechaza horas imposibles y las que no son en punto", () => {
    expect(errors({ defenseTime: "25:99" })?.defenseTime).toBeDefined();
    expect(errors({ defenseTime: "09:30" })?.defenseTime?.[0]).toContain("en punto");
  });

  it("una persona, un solo rol: dice quién se repite y dónde ya está", () => {
    expect(errors({ memberTwo: "Ing. Ana Loor" })?.memberTwo).toEqual(["Ing. Ana Loor ya está como evaluador/a 1: elige a otra persona."]);
    expect(errors({ memberOne: " dr.  luis mero " })?.memberOne?.[0]).toContain("ya está como presidente/a");
  });

  it("el tutor/a no puede evaluar ni presidir", () => {
    expect(errors({ president: "Ing. Paola Vaca" })?.president?.[0]).toBe(
      "Ing. Paola Vaca es el tutor/a: asiste como observador/a y no puede integrar el tribunal.",
    );
  });

  it("el borrador también valida los roles", () => {
    const draft = tribunalDraftSchema.safeParse({ registrationId: 1, president: "Ing. Ana Loor", memberOne: "Ing. Ana Loor" });
    expect(draft.error?.flatten().fieldErrors.memberOne?.[0]).toContain("ya está como presidente/a");
  });
});
