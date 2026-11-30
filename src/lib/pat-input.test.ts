import { describe, expect, it } from "vitest";
import { personalInput, proposalInput } from "@/lib/pat-input";

describe("proposalInput", () => {
  it("lee las articulaciones como campos del formulario web", () => {
    const result = proposalInput({ title: "x", articulation_investigacion: "Proyecto A", articulation_docencia: "" });
    expect(result.articulationDetails).toEqual({ investigacion: "Proyecto A", docencia: "" });
  });

  it("respeta el objeto enviado por la app", () => {
    const result = proposalInput({ articulationDetails: { vinculacion: "Proyecto B" } });
    expect(result.articulationDetails).toEqual({ vinculacion: "Proyecto B" });
  });

  it("ignora articulaciones en formato antiguo", () => {
    expect(proposalInput({ articulations: ["investigacion"] }).articulationDetails).toEqual({});
  });

  it("conserva la opción de articulación del formulario web", () => {
    const result = proposalInput({ articulationType: "vinculacion" });
    expect(result.articulationDetails).toEqual({});
    expect(result.articulationType).toBe("vinculacion");
  });
});

describe("personalInput", () => {
  it("arma la lista de discapacidades desde las casillas del formulario", () => {
    const result = personalInput({ hasDisability: "on", disability_Visual: "30", "disability_Física": "", hasNee: "false" });
    // Un tipo marcado sin grado llega vacío para que la validación lo señale.
    expect(result.disabilities).toEqual([
      { type: "Visual", degree: "30" },
      { type: "Física", degree: "" },
    ]);
  });

  it("respeta la lista enviada por la app", () => {
    const list = [{ type: "Auditiva", degree: 20 }];
    expect(personalInput({ disabilities: list }).disabilities).toBe(list);
  });
});
