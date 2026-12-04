import { describe, expect, it } from "vitest";
import { calendarLinks, defenseChange, mapsLink } from "@/lib/defense";

const defense = {
  id: 3,
  defenseDate: "2026-12-16",
  defenseTime: "11:00",
  place: "Auditorio Agropecuaria",
  title: "Efecto de la harina de cáscara de plátano",
  studentName: "Juan Pérez",
  members: ["Ing. Valter Mero Rosado"],
};

describe("enlaces de la defensa", () => {
  it("Google Calendar recibe inicio y fin en UTC (1 hora)", () => {
    const { google } = calendarLinks(defense);
    const url = new URL(google);
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe("20261216T160000Z/20261216T170000Z");
    expect(url.searchParams.get("location")).toBe("Auditorio Agropecuaria");
  });

  it("Outlook (Microsoft 365) recibe inicio y fin en ISO UTC", () => {
    const url = new URL(calendarLinks(defense).outlook);
    expect(url.origin + url.pathname).toBe("https://outlook.office.com/calendar/0/deeplink/compose");
    expect(url.searchParams.get("startdt")).toBe("2026-12-16T16:00:00Z");
    expect(url.searchParams.get("enddt")).toBe("2026-12-16T17:00:00Z");
    expect(url.searchParams.get("subject")).toContain("Defensa");
  });

  it("«Cómo llegar» busca el lugar en Google Maps dentro de la ULEAM", () => {
    const url = new URL(mapsLink("Auditorio Agropecuaria"));
    expect(url.searchParams.get("query")).toBe("Auditorio Agropecuaria, ULEAM, Manta");
  });
});

describe("cambio de la defensa", () => {
  const at = (minute: number) => `2026-12-03T10:${String(minute).padStart(2, "0")}:00Z`;

  it("sin reasignación no hay cambio", () => {
    expect(defenseChange([{ type: "TRIBUNAL_ASSIGNED", detail: "2026-12-16 11:00, Auditorio", created_at: at(1) }])).toBeNull();
  });

  it("al anular y volver a asignar, muestra cómo estaba antes", () => {
    const change = defenseChange([
      { type: "APPROVED", detail: null, created_at: at(0) },
      { type: "TRIBUNAL_ASSIGNED", detail: "2026-12-15 09:00, Sala de Docentes", created_at: at(1) },
      { type: "TRIBUNAL_REMOVED", detail: null, created_at: at(2) },
      { type: "TRIBUNAL_ASSIGNED", detail: "2026-12-16 11:00, Auditorio Agropecuaria", created_at: at(3) },
    ]);
    expect(change).toEqual({ before: { date: "2026-12-15", time: "09:00", place: "Sala de Docentes" }, changedAt: at(3) });
  });

  it("un lugar con comas se conserva completo", () => {
    const change = defenseChange([
      { type: "TRIBUNAL_ASSIGNED", detail: "2026-12-15 09:00, Edificio B, aula 3", created_at: at(1) },
      { type: "TRIBUNAL_REMOVED", detail: null, created_at: at(2) },
      { type: "TRIBUNAL_ASSIGNED", detail: "2026-12-16 11:00, Auditorio", created_at: at(3) },
    ]);
    expect(change?.before.place).toBe("Edificio B, aula 3");
  });

  it("si la anularon y aún no la reasignan, no hay cambio que mostrar", () => {
    expect(
      defenseChange([
        { type: "TRIBUNAL_ASSIGNED", detail: "2026-12-15 09:00, Sala", created_at: at(1) },
        { type: "TRIBUNAL_REMOVED", detail: null, created_at: at(2) },
      ]),
    ).toBeNull();
  });

  it("detecta una reprogramación", () => {
    const change = defenseChange([
      { type: "TRIBUNAL_ASSIGNED", detail: "2026-12-15 09:00, Sala", created_at: at(1) },
      { type: "TRIBUNAL_RESCHEDULED", detail: "2026-12-17 10:00, Auditorio", created_at: at(2) },
    ]);
    expect(change).toEqual({ before: { date: "2026-12-15", time: "09:00", place: "Sala" }, changedAt: at(2) });
  });
});
