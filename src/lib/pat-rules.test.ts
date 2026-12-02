import { describe, expect, it } from "vitest";
import { canSubmit, personalDataComplete, proposalComplete, submissionRequirements, type MemberStatus } from "@/lib/pat-rules";

const words = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`).join(" ");

const ticProposal = {
  approval_option: "Trabajo de Integración Curricular",
  modality: "Sistematización de experiencias",
  title: "Sistema web para la gestión de titulación",
  problem: words(900),
  research_line: "Salud y Calidad de Vida",
};

const fullData = {
  level: "9",
  parallel: "A",
  birthDate: "2000-01-01",
  nationality: "Ecuatoriana",
  maritalStatus: "SOLTERO",
  province: "Manabí",
  canton: "Manta",
  hasNee: false,
};

const member = (
  name: string,
  overrides: { status?: MemberStatus; signed?: boolean; scanned?: boolean; complete?: boolean } = {},
) => ({
  name,
  status: overrides.status ?? "ACCEPTED",
  signed: overrides.signed ?? true,
  scanned: overrides.scanned ?? false,
  extra_data: overrides.complete === false ? {} : fullData,
});

const ready = (input: Omit<Parameters<typeof submissionRequirements>[0], "proposal">) =>
  canSubmit(submissionRequirements({ ...input, proposal: ticProposal }));

describe("submissionRequirements", () => {
  it("un registro individual completo y firmado se puede enviar", () => {
    expect(ready({ participationType: "INDIVIDUAL", members: [member("Ana")] })).toBe(true);
  });

  it("falta la firma o los datos informativos", () => {
    expect(ready({ participationType: "INDIVIDUAL", members: [member("Ana", { signed: false })] })).toBe(false);
    expect(ready({ participationType: "INDIVIDUAL", members: [member("Ana", { complete: false })] })).toBe(false);
  });

  it("el escaneado propio reemplaza a la firma digital", () => {
    expect(ready({ participationType: "INDIVIDUAL", members: [member("Ana", { signed: false, scanned: true })] })).toBe(true);
  });

  it("en pareja cada integrante firma o sube su propio escaneado", () => {
    const ana = member("Ana", { signed: false, scanned: true });
    expect(ready({ participationType: "GRUPAL", members: [ana, member("Luis", { signed: false })] })).toBe(false);
    expect(ready({ participationType: "GRUPAL", members: [ana, member("Luis", { signed: false, scanned: true })] })).toBe(true);
    expect(ready({ participationType: "GRUPAL", members: [ana, member("Luis")] })).toBe(true);
  });

  it("un registro grupal exige un compañero/a que haya aceptado", () => {
    expect(ready({ participationType: "GRUPAL", members: [member("Ana")] })).toBe(false);
    expect(
      ready({
        participationType: "GRUPAL",
        members: [member("Ana"), member("Luis", { status: "INVITED", signed: false })],
      }),
    ).toBe(false);
    expect(ready({ participationType: "GRUPAL", members: [member("Ana"), member("Luis")] })).toBe(true);
  });

  it("ignora a quien rechazó la invitación", () => {
    expect(
      ready({
        participationType: "INDIVIDUAL",
        members: [member("Ana"), member("Luis", { status: "DECLINED", signed: false })],
      }),
    ).toBe(true);
  });
});

describe("proposalComplete", () => {
  it("una propuesta TIC completa está lista", () => {
    expect(proposalComplete(ticProposal)).toBe(true);
  });

  it("el complexivo está completo sin propuesta ni modalidad", () => {
    expect(
      proposalComplete({
        approval_option: "Examen de carácter complexivo",
        modality: null,
        title: "Examen de carácter complexivo",
        problem: null,
        research_line: null,
      }),
    ).toBe(true);
  });

  it("una propuesta con cualquier cantidad de palabras está lista; sin línea de investigación sí", () => {
    expect(proposalComplete({ ...ticProposal, problem: words(50) })).toBe(true);
    expect(proposalComplete({ ...ticProposal, problem: words(1) })).toBe(true);
    expect(proposalComplete({ ...ticProposal, problem: words(1201) })).toBe(false);
    expect(proposalComplete({ ...ticProposal, problem: "" })).toBe(false);
    expect(proposalComplete({ ...ticProposal, research_line: null })).toBe(true);
  });

  it("Unidad de Titulación exige lo mismo que el TIC", () => {
    expect(
      proposalComplete({ approval_option: "Unidad de Titulación", modality: null, problem: null, research_line: null, title: "Tema" }),
    ).toBe(false);
    expect(proposalComplete({ ...ticProposal, approval_option: "Unidad de Titulación" })).toBe(true);
  });

  it("un registro anterior al V3 queda pendiente de la propuesta", () => {
    const requirements = submissionRequirements({
      participationType: "INDIVIDUAL",
      members: [member("Ana")],
      proposal: { ...ticProposal, problem: null, research_line: null },
    });
    expect(requirements.find((item) => item.key === "proposal")?.done).toBe(false);
    expect(canSubmit(requirements)).toBe(false);
  });
});

describe("personalDataComplete V3", () => {
  it("exige responder la pregunta de NEE", () => {
    const { hasNee: _omit, ...withoutNee } = fullData;
    void _omit;
    expect(personalDataComplete(withoutNee)).toBe(false);
    expect(personalDataComplete(fullData)).toBe(true);
  });
});
