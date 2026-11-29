import { describe, expect, it } from "vitest";
import { compareVersions, updateStatus } from "@/lib/app-release";

describe("compareVersions", () => {
  it("compara por partes numéricas, no como texto", () => {
    expect(compareVersions("1.10.0", "1.9.0")).toBe(1);
    expect(compareVersions("1.1.0", "1.1.0")).toBe(0);
    expect(compareVersions("1.0.9", "1.1")).toBe(-1);
  });

  it("trata una versión ilegible como la más antigua", () => {
    expect(compareVersions("", "1.0.0")).toBe(-1);
  });
});

describe("updateStatus", () => {
  const release = { version: "1.2.0", minVersion: "1.1.0" };

  it("al día con la última versión", () => {
    expect(updateStatus("1.2.0", release)).toBe("current");
  });

  it("sugiere actualizar si es anterior pero aún compatible", () => {
    expect(updateStatus("1.1.0", release)).toBe("optional");
  });

  it("exige actualizar si es anterior a la mínima", () => {
    expect(updateStatus("1.0.0", release)).toBe("required");
  });
});
