import { describe, expect, it } from "vitest";
import {
  ecuadorNow,
  firstFreeSlot,
  mondayOf,
  slotProblems,
  teacherWeek,
  weekday,
  weekMatrix,
  workload,
  type Busy,
} from "@/lib/schedule-rules";

// Miércoles 9 de diciembre de 2026.
const WED = "2026-12-09";
const now = { date: "2026-12-07", hour: 10 };
const busy: Busy = {
  classes: [{ teacher: "Ing. Ana Loor", weekday: 3, start: "09:00", end: "11:00", subject: "Redes" }],
  defenses: [
    {
      id: 1,
      registrationId: 10,
      date: WED,
      time: "14:00",
      place: "Auditorio FACCI",
      people: ["Ing. Luis Mera", null],
      status: "DRAFT",
      student: "Juan Pérez",
    },
  ],
};

describe("fechas", () => {
  it("lunes de la semana y día", () => {
    expect(weekday(WED)).toBe(3);
    expect(mondayOf(WED)).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
  });
  it("hora de Ecuador", () => {
    expect(ecuadorNow(new Date("2026-12-09T03:30:00Z"))).toEqual({ date: "2026-12-08", hour: 22 });
  });
});

describe("choques", () => {
  it("dice exactamente con qué choca una clase", () => {
    expect(slotProblems(WED, 10, { people: ["ing. ana  loor"] }, busy, now)).toEqual([
      "ing. ana  loor tiene clase de Redes de 09:00 a 11:00.",
    ]);
    expect(slotProblems(WED, 11, { people: ["Ing. Ana Loor"] }, busy, now)).toEqual([]);
  });
  it("un borrador aparta el horario de sus docentes y del lugar", () => {
    const problems = slotProblems(WED, 14, { people: ["Ing. Luis Mera"], place: "auditorio facci" }, busy, now);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain("en borrador");
    expect(problems[1]).toContain("Auditorio FACCI");
  });
  it("no choca consigo mismo al reprogramar", () => {
    expect(slotProblems(WED, 14, { people: ["Ing. Luis Mera"], excludeRegistrationId: 10 }, busy, now)).toEqual([]);
  });
  it("fin de semana, fuera de horario y pasado", () => {
    expect(slotProblems("2026-12-12", 9, { people: [] }, busy, now)[0]).toContain("lunes a viernes");
    expect(slotProblems(WED, 20, { people: [] }, busy, now)[0]).toContain("19:00");
    expect(slotProblems("2026-12-07", 10, { people: [] }, busy, now)).toEqual(["Esa hora ya pasó."]);
    expect(slotProblems("2026-12-07", 11, { people: [] }, busy, now)).toEqual([]);
  });
});

describe("matriz y primer horario libre", () => {
  it("la matriz marca ocupado lo que choca", () => {
    const matrix = weekMatrix("2026-12-07", { people: ["Ing. Ana Loor"] }, busy, now);
    expect(matrix).toHaveLength(13);
    expect(matrix[2][2].problems.length).toBeGreaterThan(0); // miércoles 09:00
    expect(matrix[4][2].problems).toEqual([]); // miércoles 11:00
  });
  it("encuentra el primer horario libre saltando lo ocupado", () => {
    const allDay = Array.from({ length: 5 }, (_, i) => ({
      teacher: "Ing. Ana Loor",
      weekday: i + 1,
      start: "07:00",
      end: "21:00",
      subject: "Tesis",
    }));
    const full: Busy = { classes: allDay.filter((block) => block.weekday !== 4), defenses: [] };
    expect(firstFreeSlot("2026-12-07", { people: ["Ing. Ana Loor"] }, full, now)).toEqual({ date: "2026-12-10", hour: 7 });
    expect(firstFreeSlot("2026-12-07", { people: ["Ing. Ana Loor"] }, { classes: allDay, defenses: [] }, now, 10)).toBeNull();
  });
});

it("semana del docente y su carga", () => {
  const week = teacherWeek("2026-12-07", "Ing. Luis Mera", busy, now);
  expect(week[7][2]).toMatchObject({ kind: "draft", label: "Juan Pérez" }); // miércoles 14:00
  expect(week[0][0].kind).toBe("past");
  expect(week[0][1].kind).toBe("free");
  expect(workload("Ing. Luis Mera", busy.defenses)).toEqual({ published: 0, drafts: 1 });
});
