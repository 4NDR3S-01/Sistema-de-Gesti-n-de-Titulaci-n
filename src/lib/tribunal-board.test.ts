import { describe, expect, it } from "vitest";
import { emptyDraft, firstEmptyRole, placeTeacher } from "@/lib/tribunal-board";

const draft = { ...emptyDraft, president: "Ing. Aldo", memberOne: "Ing. Ana", tutor: "Ing. Luis" };

describe("poner a un docente en un rol", () => {
  it("en un rol libre no reemplaza a nadie", () => {
    expect(placeTeacher(draft, "Ing. Eva", "memberTwo")).toEqual({
      fields: { ...draft, memberTwo: "Ing. Eva" },
      movedFrom: null,
      replaced: null,
    });
  });
  it("en un rol ocupado dice a quién reemplaza", () => {
    expect(placeTeacher(draft, "Ing. Eva", "president").replaced).toBe("Ing. Aldo");
  });
  it("una persona no queda en dos roles: se mueve", () => {
    const result = placeTeacher(draft, "Ing. Ana", "president");
    expect(result.fields).toMatchObject({ president: "Ing. Ana", memberOne: "" });
    expect(result).toMatchObject({ movedFrom: "memberOne", replaced: "Ing. Aldo" });
  });
  it("el mismo rol no cambia nada", () => {
    expect(placeTeacher(draft, "Ing. Ana", "memberOne")).toEqual({ fields: draft, movedFrom: null, replaced: null });
  });
  it("sugiere el primer rol libre, evaluadores primero", () => {
    expect(firstEmptyRole(draft)).toBe("memberTwo");
    expect(firstEmptyRole(emptyDraft)).toBe("memberOne");
  });
});
