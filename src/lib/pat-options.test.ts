import { describe, expect, it } from "vitest";
import {
  countWords,
  disabilityTypes,
  patApprovalOptions,
  patResearchLines,
} from "@/lib/pat-options";

describe("opciones del formato V3", () => {
  it("cuenta palabras ignorando espacios y saltos de línea", () => {
    expect(countWords("")).toBe(0);
    expect(countWords(null)).toBe(0);
    expect(countWords("  uno\n\ndos  tres ")).toBe(3);
  });

  it("ofrece solo las dos opciones de aprobación", () => {
    expect(patApprovalOptions).toEqual(["Trabajo de Integración Curricular", "Unidad de Titulación"]);
  });

  it("trae las 10 líneas de investigación y los 7 tipos de discapacidad", () => {
    expect(patResearchLines).toHaveLength(10);
    expect(patResearchLines[5]).toBe("Tecnologías de la Información y las Comunicaciones (TICs)");
    expect(disabilityTypes).toEqual([
      "Visual", "Física", "Auditiva", "Intelectual", "Psicosocial", "Lenguaje", "Múltiple",
    ]);
  });
});
