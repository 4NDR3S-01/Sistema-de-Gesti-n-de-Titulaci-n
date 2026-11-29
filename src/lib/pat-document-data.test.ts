import { describe, expect, it } from "vitest";
import { personalFormValues, proposalFormValues } from "@/lib/pat-document-data";
import type { PatDetail, PatMember } from "@/lib/data/pat";

describe("valores iniciales del formulario V3", () => {
  it("aplana discapacidades y NEE en campos del formulario", () => {
    const member = {
      semester: 9,
      extra_data: {
        level: "Noveno nivel",
        disabilities: [{ type: "Visual", degree: 30 }],
        hasNee: true,
        neeDetail: "Dislexia",
      },
    } as unknown as PatMember;
    expect(personalFormValues(member)).toMatchObject({
      level: "Noveno nivel",
      hasDisability: "on",
      disability_Visual: "30",
      hasNee: "true",
      neeDetail: "Dislexia",
    });
  });

  it("deja sin responder la NEE de un registro anterior al V3", () => {
    const member = { semester: 9, extra_data: { level: "Noveno nivel" } } as unknown as PatMember;
    expect(personalFormValues(member).hasNee).toBe("");
  });

  it("aplana la propuesta y las articulaciones", () => {
    const detail = {
      registration: {
        approval_option: "Trabajo de Integración Curricular",
        modality: "Sistematización de experiencias",
        participation_type: "INDIVIDUAL",
        requested_tutor: "Ing. Ana Pérez",
        requested_tutor_title: "Magíster en Software",
        title: "Tema",
        problem: "Propuesta",
        research_line: "Salud y Calidad de Vida",
        articulation_details: { vinculacion: "Proyecto B" },
      },
    } as unknown as PatDetail;
    expect(proposalFormValues(detail)).toEqual({
      approvalOption: "Trabajo de Integración Curricular",
      modality: "Sistematización de experiencias",
      participationType: "INDIVIDUAL",
      requestedTutor: "Ing. Ana Pérez",
      requestedTutorTitle: "Magíster en Software",
      title: "Tema",
      proposal: "Propuesta",
      researchLine: "Salud y Calidad de Vida",
      articulation_investigacion: "",
      articulation_vinculacion: "Proyecto B",
      articulation_docencia: "",
    });
  });
});
