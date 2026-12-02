import { describe, expect, it } from "vitest";
import { buildCalendar, defenseEvent } from "@/lib/ics";

const tribunal = {
  id: 7,
  defenseDate: "2026-12-15",
  defenseTime: "09:30",
  place: "Auditorio, Facultad; bloque A",
  title: "Sistema web para la gestión de titulación",
  studentName: "Juan Pérez",
  members: ["Ing. Paola Alcívar Vaca", "Ing. Valter Mero Rosado"],
};

describe("archivo de calendario (.ics)", () => {
  it("la defensa dura 1 hora y la hora de Ecuador (UTC-5) se guarda en UTC", () => {
    const ics = buildCalendar("Defensas", [defenseEvent(tribunal, "https://g.example")]);
    expect(ics).toContain("DTSTART:20261215T143000Z");
    expect(ics).toContain("DTEND:20261215T153000Z");
    expect(ics).toContain("UID:defensa-7@titulacion");
  });

  it("es un calendario válido con saltos de línea CRLF y texto escapado", () => {
    const ics = buildCalendar("Defensas", [defenseEvent(tribunal, "https://g.example")]);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(ics).toContain("LOCATION:Auditorio\\, Facultad\\; bloque A");
    expect(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
  });

  it("un calendario sin defensas sigue siendo válido (para la suscripción)", () => {
    const ics = buildCalendar("Defensas", []);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).not.toContain("BEGIN:VEVENT");
  });
});
