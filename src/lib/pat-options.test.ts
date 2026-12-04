import { describe, expect, it } from "vitest";
import {
  approvalOptionsFor,
  COMPLEXIVO_OPTION,
  countWords,
  isComplexivo,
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

  it("reconoce las tres opciones de aprobación", () => {
    expect(patApprovalOptions).toEqual([
      "Trabajo de Integración Curricular",
      "Unidad de Titulación",
      "Examen de carácter complexivo",
    ]);
  });

  it("cada carrera ofrece su opción y, si la marca, el complexivo", () => {
    expect(approvalOptionsFor({ approval_option: "Unidad de Titulación", offers_complexivo: true })).toEqual([
      "Unidad de Titulación",
      COMPLEXIVO_OPTION,
    ]);
    expect(
      approvalOptionsFor({ approval_option: "Trabajo de Integración Curricular", offers_complexivo: false }),
    ).toEqual(["Trabajo de Integración Curricular"]);
  });

  it("identifica el examen complexivo", () => {
    expect(isComplexivo("Examen de carácter complexivo")).toBe(true);
    expect(isComplexivo("Unidad de Titulación")).toBe(false);
    expect(isComplexivo(null)).toBe(false);
  });

  it("trae las 10 líneas de investigación y los 7 tipos de discapacidad", () => {
    expect(patResearchLines).toHaveLength(10);
    expect(patResearchLines[5]).toBe("Tecnologías de la Información y las Comunicaciones (TICs)");
    expect(disabilityTypes).toEqual([
      "Visual", "Física", "Auditiva", "Intelectual", "Psicosocial", "Lenguaje", "Múltiple",
    ]);
  });
});
