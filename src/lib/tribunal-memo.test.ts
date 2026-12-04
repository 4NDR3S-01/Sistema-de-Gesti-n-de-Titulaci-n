import { readFileSync } from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";
import { describe, expect, it } from "vitest";
import { nextMemoNumber } from "@/components/tribunals/memo-download";
import { buildTribunalMemo, degreeSuffix, memoDate, memoFields, memoTime, teacherLine, type MemoData } from "@/lib/tribunal-memo";

const template = readFileSync(path.join(process.cwd(), "src/lib/templates/convocatoria-defensa.docx"));

const data: MemoData = {
  number: "Uleam-FCVT-CA-2026-2-16",
  memoDate: "2026-11-11",
  president: "Ing. Valter Mero Rosado, Mg.",
  memberOne: "Ing. Aldo Mendoza González, Mg.",
  memberTwo: "Ing. Yessenia García Montes, Ph.D.",
  tutor: "Ing. Paola Alcivar Vaca, Mg.",
  students: [{ name: "Yudiria Lissette", lastname: "Pachay González", sex: "FEMENINO" }],
  career: "Agronegocios",
  title: "Efecto de la sustitución parcial de harina de trigo & <otros>",
  defenseDate: "2026-11-12",
  defenseTime: "11:00",
  place: "Auditorio Agropecuaria",
  signerName: "Ing. Paola Alcivar Vaca, Mg.",
  signerRole: "Miembro de Comisión Académica",
  signerCareer: "Carrera Agropecuaria-Agroindustria-Agronegocios",
  preparedBy: "Diana Saltos",
};

const textOf = (docx: Buffer) => {
  const xml = new AdmZip(docx).readAsText("word/document.xml");
  return { xml, text: [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("") };
};

describe("convocatoria a la defensa", () => {
  it("escribe fechas y horas como la plantilla", () => {
    expect(memoDate("2026-11-12")).toBe("12 de noviembre del 2026");
    expect(memoTime("11:00")).toBe("11H00");
  });

  it("abrevia el grado del catálogo de docentes", () => {
    expect(degreeSuffix("Magíster en Software")).toBe("Mg.");
    expect(degreeSuffix("Doctor en Ciencias Agrarias")).toBe("Ph.D.");
    expect(degreeSuffix("PhD.")).toBe("Ph.D.");
    expect(degreeSuffix(null)).toBe("");
    expect(teacherLine("Ing.  Aldo Mendoza González", "Magíster en Agronegocios")).toBe("Ing. Aldo Mendoza González, Mg.");
    expect(teacherLine("Ing. Aldo Mendoza", null)).toBe("Ing. Aldo Mendoza");
  });

  it("nombra a uno o a varios estudiantes", () => {
    expect(memoFields(data)).toMatchObject({
      para_estudiantes: "Srta. Yudiria Lissette Pachay González.",
      rol_estudiante: "Estudiante ",
      etiqueta_estudiantes: "Estudiante:",
      estudiantes: "PACHAY GONZÁLEZ YUDIRIA LISSETTE",
    });
    const pair = memoFields({ ...data, students: [...data.students, { name: "Luis", lastname: "Mero", sex: "MASCULINO" }] });
    expect(pair).toMatchObject({
      para_estudiantes: "Srta. Yudiria Lissette Pachay González y Sr. Luis Mero.",
      rol_estudiante: "Estudiantes ",
      estudiantes: "PACHAY GONZÁLEZ YUDIRIA LISSETTE, MERO LUIS",
    });
  });

  it("rellena la plantilla sin dejar marcadores y escapa el texto", () => {
    const { xml, text } = textOf(buildTribunalMemo(template, data));
    expect(xml).not.toMatch(/\{\{/);
    expect(xml).toContain("harina de trigo &amp; &lt;otros&gt;");
    for (const piece of [
      "Memorándum Nro. Uleam-FCVT-CA-2026-2-16",
      "Ing. Valter Mero Rosado, Mg. -Presidente de Tribunal de Titulación",
      "Ing. Paola Alcivar Vaca, Mg.-Docente Tutor Del Trabajo De Titulación",
      "Estudiante de la carrera Agronegocios",
      "Manta, 11 de noviembre del 2026",
      "12 de noviembre del 2026",
      "11H00",
      "Auditorio Agropecuaria",
      "Elaborado por: Diana Saltos",
    ]) {
      expect(text).toContain(piece);
    }
  });

  it("sugiere el siguiente número de memorándum", () => {
    expect(nextMemoNumber("Uleam-FCVT-CA-2026-2-16")).toBe("Uleam-FCVT-CA-2026-2-17");
    expect(nextMemoNumber("MEM-009")).toBe("MEM-010");
    expect(nextMemoNumber("sin número")).toBe("sin número");
  });
});
