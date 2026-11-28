import { describe, expect, it } from "vitest";
import { buildPatPdf } from "@/lib/pat-pdf";
import type { PatDocumentData, PatDocumentMember } from "@/lib/pat-document-types";

const member: PatDocumentMember = {
  fullName: "Ana Pérez Loor",
  cedula: "1312345678",
  sex: "Femenino",
  faculty: "Facultad de Ciencias de la Vida y Tecnologías",
  career: "Agronegocios",
  institutionalEmail: "e1312345678@live.uleam.edu.ec",
  personalEmail: "ana@example.com",
  phone: "0991234567",
  landline: "",
  level: "Noveno nivel",
  parallel: "A",
  birthDate: "2001-04-02",
  nationality: "Ecuatoriana",
  maritalStatus: "Soltero/a",
  province: "Manabí",
  canton: "Manta",
  disabilities: [{ type: "Psicosocial", degree: 35 }],
  hasNee: true,
  neeDetail: "Dislexia",
};

const base: PatDocumentData = {
  registrationId: 7,
  version: "28/11/26",
  participationType: "INDIVIDUAL",
  approvalOption: "Trabajo de Integración Curricular",
  modality: "Proyectos de investigación",
  requestedTutor: "Ing. Paola Vaca",
  requestedTutorTitle: "Magister en Agronegocios",
  title: "Harina de cascara de platano en galletas",
  proposal: Array.from({ length: 1100 }, (_, i) => `palabra${i}`).join(" "),
  researchLine: "Salud y Calidad de Vida",
  articulationDetails: { vinculacion: "Proyecto Agrovida" },
  members: [member],
};

/** Texto del PDF sin comprimir (jsPDF escribe las cadenas tal cual). */
const pdfText = (data: PatDocumentData) => Buffer.from(buildPatPdf(data)).toString("latin1");

describe("buildPatPdf V3", () => {
  it("imprime la propuesta, la línea elegida, la articulación y el tutor", () => {
    const text = pdfText(base);
    expect(text).toContain("palabra1099");
    expect(text).toContain("Salud y Calidad de Vida");
    expect(text).toContain("Proyecto Agrovida");
    expect(text).toContain("Magister en Agronegocios");
  });

  it("imprime las discapacidades con su grado y las NEE", () => {
    const text = pdfText(base);
    expect(text).toContain("Psicosocial");
    expect(text).toContain("35 %");
    expect(text).toContain("Dislexia");
  });

  it("con Unidad de Titulación marca lo que no aplica", () => {
    const text = pdfText({
      ...base,
      approvalOption: "Unidad de Titulación",
      modality: null,
      proposal: null,
      researchLine: null,
      articulationDetails: {},
    });
    expect(text).toContain("Unidad de Titulaci");
    expect(text).toContain("No aplica");
    expect(text).not.toContain("palabra1099");
  });

  it("ya no imprime el certificado de votación", () => {
    expect(pdfText(base)).not.toContain("Certificado de Votaci");
  });
});
