import { describe, expect, it } from "vitest";
import { findTeacher, teacherKey } from "@/lib/teacher-rules";

const catalog = [
  { id: 1, name: "Ing. Paola Alcívar Vaca", title: "Magíster en Agronegocios" },
  { id: 2, name: "Dr. Luis Mero", title: null },
];

describe("catálogo de docentes", () => {
  it("compara nombres sin importar mayúsculas ni espacios de más", () => {
    expect(teacherKey("  ing.  paola   ALCÍVAR vaca ")).toBe(teacherKey("Ing. Paola Alcívar Vaca"));
  });

  it("encuentra al docente del catálogo y devuelve su nombre y título oficiales", () => {
    expect(findTeacher(catalog, "ing. paola alcívar vaca")).toEqual(catalog[0]);
    expect(findTeacher(catalog, "Ing. Inventado Pérez")).toBeUndefined();
    expect(findTeacher(catalog, "")).toBeUndefined();
  });
});
