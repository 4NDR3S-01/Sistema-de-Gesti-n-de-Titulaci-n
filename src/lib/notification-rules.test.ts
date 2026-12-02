import { describe, expect, it } from "vitest";
import { studentNotifications, type StudentSituation } from "@/lib/notification-rules";

const base: StudentSituation = {
  profileComplete: true,
  registration: null,
};

const reg = (overrides: Partial<NonNullable<StudentSituation["registration"]>> = {}): StudentSituation["registration"] => ({
  status: "DRAFT",
  participationType: "INDIVIDUAL",
  role: "LEADER",
  myStatus: "ACCEPTED",
  leaderName: "Juan",
  partner: null,
  mySigned: false,
  canSubmit: false,
  observations: null,
  hasTribunal: false,
  ...overrides,
});

const ids = (situation: StudentSituation) => studentNotifications(situation).map((item) => item.id);

describe("avisos del estudiante", () => {
  it("sin datos completos se pide completar Mis datos y lleva de vuelta al PAT", () => {
    const [first] = studentNotifications({ ...base, profileComplete: false });
    expect(first.id).toBe("profile");
    expect(first.href).toBe("/perfil?volver=pat");
  });

  it("con datos y sin registro invita a registrar el tema", () => {
    expect(ids(base)).toEqual(["start"]);
  });

  it("la invitación pendiente es lo único que se muestra al invitado", () => {
    expect(ids({ ...base, registration: reg({ role: "MEMBER", myStatus: "INVITED" }) })).toEqual(["invitation"]);
  });

  it("en pareja sin compañero/a, el autor debe invitar a alguien", () => {
    expect(ids({ ...base, registration: reg({ participationType: "GRUPAL" }) })).toContain("teammate");
  });

  it("si la invitación sigue pendiente, el autor lo sabe", () => {
    expect(ids({ ...base, registration: reg({ participationType: "GRUPAL", partner: { name: "Ana", status: "INVITED" } }) })).toContain("waiting-teammate");
  });

  it("con todo listo, el autor ve que puede enviar; el compañero/a, que el autor lo enviará", () => {
    expect(ids({ ...base, registration: reg({ mySigned: true, canSubmit: true }) })).toContain("ready");
    expect(ids({ ...base, registration: reg({ role: "MEMBER", mySigned: true, canSubmit: true }) })).toContain("ready-member");
  });

  it("falta la firma propia cuando el equipo está completo", () => {
    expect(ids({ ...base, registration: reg() })).toContain("signature");
    expect(ids({ ...base, registration: reg({ participationType: "GRUPAL", partner: { name: "Ana", status: "INVITED" } }) })).not.toContain("signature");
  });

  it("en revisión, devuelto, aprobado y con tribunal", () => {
    expect(ids({ ...base, registration: reg({ status: "PENDING", mySigned: true }) })).toEqual(["pending"]);
    const returned = studentNotifications({ ...base, registration: reg({ status: "RETURNED", observations: "Ajustar" }) });
    expect(returned[0]).toMatchObject({ id: "returned", detail: "Ajustar", tone: "danger" });
    expect(ids({ ...base, registration: reg({ status: "APPROVED" }) })).toEqual(["approved"]);
    expect(studentNotifications({ ...base, registration: reg({ status: "APPROVED", hasTribunal: true }) })[0].title).toContain("defensa");
  });
});
