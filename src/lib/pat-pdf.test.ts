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
  level: "Noveno",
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
  modality: "Sistematización de experiencias",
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
    expect(text).toContain("Docencia");
    expect(text).toContain("Magister en Agronegocios");
  });

  it("imprime las discapacidades con su grado y las NEE", () => {
    const text = pdfText(base);
    expect(text).toContain("Psicosocial");
    expect(text).toContain("(35)");
    expect(text).toContain("Dislexia");
  });

  it("con Unidad de Titulación imprime la misma información en la fila 1", () => {
    const text = pdfText({ ...base, approvalOption: "Unidad de Titulación" });
    expect(text).toContain("Unidad de Titulaci");
    expect(text).toContain("palabra1099");
    expect(text).toContain("Sistematizaci");
    expect(text).not.toContain("No aplica");
  });

  it("la fila 2 es siempre el Examen de carácter complexivo con No Aplica", () => {
    for (const approvalOption of ["Trabajo de Integración Curricular", "Unidad de Titulación"]) {
      const text = pdfText({ ...base, approvalOption });
      expect(text).toContain("Examen de car");
      expect(text).toContain("No Aplica.");
    }
  });

  it("en pareja nombra al otro estudiante en cada copia", () => {
    const text = pdfText({ ...base, participationType: "GRUPAL", members: [member, { ...member, fullName: "Luis Mero Cede\u00f1o" }] });
    // «Grupal» en una línea y el nombre del compañero/a en la siguiente.
    expect(text).toContain("(Grupal)");
    expect(text).not.toContain("Grupal con");
    expect(text).toContain("(Luis Mero");
    expect(text).toContain("(Ana P");
  });

  it("imprime la cabecera VERSIÓN 3 y la nota del título del tutor", () => {
    const text = pdfText(base);
    expect(text).toContain("VERSI");
    expect(text).not.toContain("REVISI");
    expect(text).not.toContain("Puede consultar el t");
  });

  it("imprime los datos informativos como el modelo", () => {
    const text = pdfText({ ...base, members: [{ ...member, academicPeriod: "2017-1", level: "Octavo nivel" }] });
    expect(text).toContain("(2017-1)");
    expect(text).toContain("(Octavo)");
    expect(text).not.toContain("Octavo nivel");
    expect(text).toContain("2 de abril del 2001");
    expect(text).toContain("(Soltera)");
    expect(text).toContain("(N/A)");
    expect(text).toContain("Sexo / Genero:");
  });

  it("ya no imprime el certificado de votación", () => {
    expect(pdfText(base)).not.toContain("Certificado de Votaci");
  });

  it("no imprime la instrucción del mecanismo, solo la respuesta", () => {
    const text = pdfText(base);
    expect(text).not.toContain("Se especifica aqu");
    expect(text).toContain("(Individual)");
  });

  it("la fila 1 lleva la opción de la carrera", () => {
    expect(pdfText({ ...base, approvalOption: "Unidad de Titulación", careerOption: "Unidad de Titulación" })).toContain(
      "(Unidad de Titulaci",
    );
  });

  it("con complexivo imprime No aplica y no imprime tema, propuesta ni tutor", () => {
    const text = pdfText({
      ...base,
      approvalOption: "Examen de carácter complexivo",
      careerOption: "Unidad de Titulación",
      title: "Examen de carácter complexivo",
      modality: null,
      proposal: null,
      researchLine: null,
      requestedTutor: null,
      requestedTutorTitle: null,
      articulationDetails: {},
    });
    expect(text).toContain("(Unidad de Titulaci");
    expect(text).toContain("(No aplica)");
    expect(text).not.toContain("palabra1099");
    expect(text).not.toContain("Ing. Paola Vaca");
    expect(text).not.toContain("Seleccionar la l");
  });
});
