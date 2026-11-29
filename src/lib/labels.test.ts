import { describe, expect, it } from "vitest";
import { dayMonthYear } from "@/lib/labels";

describe("dayMonthYear", () => {
  it("convierte AAAA-MM-DD a DD/MM/AAAA", () => {
    expect(dayMonthYear("2001-04-02")).toBe("02/04/2001");
  });
  it("deja intacto lo que no es una fecha ISO", () => {
    expect(dayMonthYear("ayer")).toBe("ayer");
  });
});
