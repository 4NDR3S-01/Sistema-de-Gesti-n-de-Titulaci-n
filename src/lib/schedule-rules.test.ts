import { describe, expect, it } from "vitest";
import {
  defenseConflicts,
  describeChanges,
  hoursUntil,
  slotWarnings,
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

describe("casos reales", () => {
  const extra: Busy = {
    ...busy,
    closed: [{ date: "2026-12-25", label: "Navidad" }],
    absences: [{ teacher: "Ing. Ana Loor", from: "2026-12-14", to: "2026-12-18", reason: "Vacaciones" }],
  };
  const catalog = { active: ["Ing. Ana Loor", "Ing. Luis Mera"] };

  it("un feriado bloquea el día y el primer horario libre lo salta", () => {
    expect(slotProblems("2026-12-25", 9, { people: [] }, extra, now)).toEqual(["Ese día no hay actividad: Navidad."]);
    expect(firstFreeSlot("2026-12-25", { people: [] }, extra, now)).toEqual({ date: "2026-12-28", hour: 7 });
  });

  it("un permiso cuenta como ocupado y se ve en su semana", () => {
    expect(slotProblems("2026-12-15", 9, { people: ["Ing. Ana Loor"] }, extra, now)).toEqual([
      "Ing. Ana Loor tiene permiso (Vacaciones) del 14 dic al 18 dic.",
    ]);
    expect(teacherWeek("2026-12-14", "Ing. Ana Loor", extra, now)[0][0]).toMatchObject({ kind: "absent", label: "Vacaciones" });
  });

  it("avisa poca anticipación, docente inactivo, sin horario y día cargado", () => {
    expect(hoursUntil("2026-12-08", 9, now)).toBe(23);
    const loaded: Busy = {
      ...extra,
      defenses: [8, 9].map((h, i) => ({
        id: 20 + i,
        registrationId: 20 + i,
        date: "2026-12-08",
        time: `0${h}:00`,
        place: null,
        people: ["Ing. Ana Loor"],
        status: "PUBLISHED" as const,
        student: "X",
      })),
    };
    expect(
      slotWarnings("2026-12-08", 15, { people: ["Ing. Ana Loor", "Ing. Luis Mera", "Ing. Ex Docente"] }, loaded, now, catalog),
    ).toEqual([
      "Faltan menos de 48 horas: avisa también por teléfono a los estudiantes y docentes.",
      "Ing. Ana Loor tendría 3 defensas ese día.",
      "Ing. Luis Mera no tiene horario de clases cargado: confirma que esté libre.",
      "Ing. Ex Docente está inactivo: elige a otro docente.",
    ]);
    expect(slotWarnings("2026-12-21", 15, { people: ["Ing. Ana Loor"] }, loaded, now, catalog)).toEqual([]);
  });

  it("detecta choques nuevos en una defensa ya agendada", () => {
    const defense = { ...busy.defenses[0], date: "2026-12-15", time: "09:00", people: ["Ing. Ana Loor", "Ing. Baja"] };
    expect(defenseConflicts(defense, extra, now, catalog)).toEqual([
      "Ing. Ana Loor tiene permiso (Vacaciones) del 14 dic al 18 dic.",
      "Ing. Baja está inactivo: reemplázalo.",
    ]);
    expect(defenseConflicts({ ...defense, date: "2026-12-01" }, extra, now, catalog)).toEqual([]);
  });

  it("describe lo que cambia al reprogramar", () => {
    expect(
      describeChanges(
        { place: "Aula 1", president: "A" },
        { place: "Aula 2", president: "A" },
        { place: "Lugar", president: "Presidente/a" },
      ),
    ).toEqual([{ label: "Lugar", from: "Aula 1", to: "Aula 2" }]);
  });
});
