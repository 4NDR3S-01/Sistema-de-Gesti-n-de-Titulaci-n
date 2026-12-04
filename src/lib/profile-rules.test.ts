import { describe, expect, it } from "vitest";
import { formatDataFor, profileComplete, profileSections, samePersonalData, type ProfileLike } from "@/lib/profile-rules";

const complete: ProfileLike = {
  cedula: "1312345678",
  name: "Ana María",
  lastname: "Zambrano Loor",
  semester: 9,
  parallel: "A",
  academic_period: "2026-2",
  sex: "FEMENINO",
  personal_email: "ana@example.com",
  phone: "0991234567",
  address: "Barrio Jocay, Manta",
  personal_data: {
    birthDate: "2001-04-02",
    nationality: "Ecuatoriana",
    maritalStatus: "Soltero/a",
    province: "Manabí",
    canton: "Manta",
    disabilities: [],
    hasNee: false,
  },
};

describe("perfil del estudiante", () => {
  it("un perfil con todo está completo", () => {
    expect(profileComplete(complete)).toBe(true);
    expect(profileSections(complete).every((section) => section.done)).toBe(true);
  });

  it("separa lo que registra secretaría de lo que llena el estudiante", () => {
    const sections = profileSections({ ...complete, parallel: null, personal_data: { ...complete.personal_data, hasNee: undefined } });
    const academic = sections.find((section) => section.key === "academico");
    const inclusion = sections.find((section) => section.key === "inclusion");
    expect(academic).toMatchObject({ done: false, ownedBy: "secretaria" });
    expect(inclusion).toMatchObject({ done: false, ownedBy: "student" });
    expect(sections).toHaveLength(6);
    expect(profileComplete({ ...complete, parallel: null })).toBe(false);
  });

  it("sin residencia o sin contacto no está completo", () => {
    expect(profileComplete({ ...complete, personal_data: { ...complete.personal_data, canton: "" } })).toBe(false);
    expect(profileComplete({ ...complete, phone: null })).toBe(false);
  });

  it("arma los datos del formato con el nivel del semestre y los datos de secretaría", () => {
    expect(formatDataFor(complete)).toMatchObject({
      level: "Noveno",
      parallel: "A",
      academicPeriod: "2026-2",
      canton: "Manta",
      hasNee: false,
    });
  });
});

describe("samePersonalData", () => {
  it("guardar lo mismo no cuenta como cambio; cambiar el cantón sí", () => {
    const data = complete.personal_data!;
    expect(samePersonalData(data, { ...data, parish: "" })).toBe(true);
    expect(samePersonalData(data, { ...data, canton: "Chone" })).toBe(false);
  });
});
