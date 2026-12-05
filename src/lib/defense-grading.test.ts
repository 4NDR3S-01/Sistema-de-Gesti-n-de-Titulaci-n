import { describe, expect, it } from "vitest";
import { actaNumber, computeGrade, DEFAULT_GRADING, gradeInWords, standing } from "@/lib/defense-grading";

describe("computeGrade", () => {
  it("60 % escrito y 40 % oral, con dos decimales", () => {
    expect(computeGrade(DEFAULT_GRADING, 8, [9, 8.5, 7])).toEqual({ oral: 8.17, final: 8.07, approved: true });
    expect(computeGrade(DEFAULT_GRADING, 6, [7, 7, 7]).approved).toBe(false);
  });
  it("aprueba justo con la nota mínima", () => {
    expect(computeGrade(DEFAULT_GRADING, 7, [7, 7, 7])).toEqual({ oral: 7, final: 7, approved: true });
  });
  it("respeta otro peso", () => {
    expect(computeGrade({ ...DEFAULT_GRADING, writtenWeight: 50 }, 10, [6, 6, 6]).final).toBe(8);
  });
});

describe("standing", () => {
  const failed = { outcome: "FAILED" as const, final_grade: 6 };
  it("sin resultados va a la primera defensa", () => {
    expect(standing(DEFAULT_GRADING, [])).toEqual({ kind: "PENDING", attempt: 1 });
  });
  it("reprobar o faltar da otra oportunidad hasta el máximo", () => {
    expect(standing(DEFAULT_GRADING, [failed])).toEqual({ kind: "RETRY", attempt: 2, used: 1 });
    expect(standing(DEFAULT_GRADING, [{ outcome: "ABSENT", final_grade: null }])).toEqual({ kind: "RETRY", attempt: 2, used: 1 });
    expect(standing(DEFAULT_GRADING, [failed, { outcome: "ABSENT", final_grade: null }])).toEqual({ kind: "FAILED_FINAL", used: 2 });
  });
  it("aprobar o desistir cierra el caso", () => {
    expect(standing(DEFAULT_GRADING, [failed, { outcome: "APPROVED", final_grade: 8.4 }])).toEqual({ kind: "APPROVED", final: 8.4 });
    expect(standing(DEFAULT_GRADING, [{ outcome: "WITHDRAWN", final_grade: null }])).toEqual({ kind: "WITHDRAWN" });
  });
});

describe("gradeInWords", () => {
  it("escribe la nota en letras", () => {
    expect(gradeInWords(9)).toBe("nueve");
    expect(gradeInWords(8.75)).toBe("ocho con setenta y cinco centésimas");
    expect(gradeInWords(7.05)).toBe("siete con cinco centésimas");
    expect(gradeInWords(10)).toBe("diez");
    expect(gradeInWords(6.01)).toBe("seis con una centésima");
    expect(gradeInWords(7.21)).toBe("siete con veintiuna centésimas");
    expect(gradeInWords(8.22)).toBe("ocho con veintidós centésimas");
  });
});

it("número de acta", () => {
  expect(actaNumber(2026, 7)).toBe("ACTA-2026-0007");
});
