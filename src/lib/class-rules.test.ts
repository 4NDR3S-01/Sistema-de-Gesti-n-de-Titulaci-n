import { describe, expect, it } from "vitest";
import { classIssues, HALF_HOURS, overlappingClass, overlapMessage } from "@/lib/class-rules";

const base = { weekday: 2, start: "09:00", end: "11:00", subject: "Bases de Datos" };

describe("horario de clases", () => {
  it("acepta una clase normal y ofrece medias horas de 07:00 a 21:00", () => {
    expect(classIssues(base)).toEqual({});
    expect(HALF_HOURS[0]).toBe("07:00");
    expect(HALF_HOURS.at(-1)).toBe("21:00");
    expect(HALF_HOURS).toHaveLength(29);
  });

  it("rechaza días, horas y materias inválidas con mensajes claros", () => {
    expect(classIssues({ ...base, weekday: 6 }).weekday).toContain("lunes a viernes");
    expect(classIssues({ ...base, start: "06:30" }).start).toBeDefined();
    expect(classIssues({ ...base, start: "09:15" }).start).toBeDefined();
    expect(classIssues({ ...base, end: "09:00" }).end).toContain("después");
    expect(classIssues({ ...base, start: "07:00", end: "13:30" }).end).toContain("6 horas");
    expect(classIssues({ ...base, end: "21:30" }).end).toBeDefined();
    expect(classIssues({ ...base, subject: " a " }).subject).toBeDefined();
  });

  it("detecta cruces del mismo día y no choca consigo misma al editar", () => {
    const classes = [{ id: 1, ...base }];
    expect(overlappingClass(classes, { ...base, start: "10:30", end: "12:00" })?.id).toBe(1);
    expect(overlappingClass(classes, { ...base, start: "11:00", end: "12:00" })).toBeNull();
    expect(overlappingClass(classes, { ...base, weekday: 3 })).toBeNull();
    expect(overlappingClass(classes, { id: 1, ...base, end: "12:00" })).toBeNull();
    expect(overlapMessage(classes[0])).toBe("Se cruza con Bases de Datos (martes de 09:00 a 11:00).");
  });
});
