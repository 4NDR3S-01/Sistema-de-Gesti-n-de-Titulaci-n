import { describe, expect, it } from "vitest";
import { copyFor, teammateView } from "@/lib/pat-access";

const members = [
  { student_id: 10, user_id: 100, role: "LEADER" as const },
  { student_id: 20, user_id: 200, role: "MEMBER" as const },
];
const student = (id: number) => ({ id, role: "STUDENT" as const });
const secretary = { id: 900, role: "SECRETARY" as const };

describe("copyFor: qué copia del formato puede ver cada uno", () => {
  it("el estudiante recibe solo su propia copia", () => {
    expect(copyFor(members, "DRAFT", student(200), null)).toEqual({ ok: true, studentId: 20 });
    expect(copyFor(members, "DRAFT", student(200), "20")).toEqual({ ok: true, studentId: 20 });
  });

  it("el estudiante no puede pedir la copia de su compañero", () => {
    expect(copyFor(members, "PENDING", student(200), "10")).toMatchObject({ ok: false, status: 403 });
  });

  it("quien no es integrante no ve nada", () => {
    expect(copyFor(members, "PENDING", student(300), null)).toMatchObject({ ok: false, status: 403 });
  });

  it("secretaría elige el integrante; sin elegir recibe la del autor", () => {
    expect(copyFor(members, "PENDING", secretary, "20")).toEqual({ ok: true, studentId: 20 });
    expect(copyFor(members, "PENDING", secretary, null)).toEqual({ ok: true, studentId: 10 });
    expect(copyFor(members, "PENDING", secretary, "99")).toMatchObject({ ok: false, status: 404 });
  });

  it("secretaría no ve borradores", () => {
    expect(copyFor(members, "DRAFT", secretary, null)).toMatchObject({ ok: false, status: 403 });
  });
});

describe("teammateView: lo que un estudiante ve de su compañero", () => {
  it("oculta cédula, firma, datos informativos y contacto", () => {
    const view = teammateView({
      id: 1,
      student_id: 20,
      name: "Ana",
      lastname: "Zambrano",
      email: "ana@live.uleam.edu.ec",
      cedula: "1311111114",
      signature: "data:image/png;base64,xxx",
      extra_data: { canton: "Manta" },
      personal_data: { canton: "Manta" },
      phone: "0991234567",
      personal_email: "ana@example.com",
      status: "ACCEPTED",
    });
    expect(view).toMatchObject({ name: "Ana", lastname: "Zambrano", email: "ana@live.uleam.edu.ec", signed: true });
    for (const key of ["cedula", "signature", "extra_data", "personal_data", "phone", "personal_email"]) {
      expect(view).not.toHaveProperty(key);
    }
  });
});
