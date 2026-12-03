import { describe, expect, it } from "vitest";
import { appRoles } from "@/lib/auth-roles";
import { helpFor } from "@/lib/help";
import { studentNotifications } from "@/lib/notification-rules";

describe("ayuda", () => {
  it.each(appRoles)("%s tiene preguntas frecuentes, sin repetidas y con respuesta", (role) => {
    const items = helpFor(role).flatMap((topic) => topic.items);
    expect(items.length).toBeGreaterThan(3);
    expect(new Set(items.map((item) => item.q)).size).toBe(items.length);
    for (const item of items) expect(item.a.length).toBeGreaterThan(20);
  });

  it("el estudiante ve lo de su defensa y no lo del personal", () => {
    const questions = helpFor("STUDENT").flatMap((topic) => topic.items.map((item) => item.q));
    expect(questions.some((q) => q.includes("defensa"))).toBe(true);
    expect(questions.some((q) => q.includes("tribunal") && q.includes("asigno"))).toBe(false);
  });
});

describe("avisos de la defensa", () => {
  const base = {
    profileComplete: true,
    registration: {
      status: "APPROVED" as const,
      participationType: "INDIVIDUAL" as const,
      role: "LEADER" as const,
      myStatus: "ACCEPTED" as const,
      leaderName: "Juan",
      partner: null,
      mySigned: true,
      canSubmit: false,
      observations: null,
      hasTribunal: true,
    },
  };
  it("la convocatoria abre «Mi defensa», no el registro", () => {
    expect(studentNotifications(base).find((n) => n.id === "approved")?.href).toBe("/mi-defensa");
  });
});
