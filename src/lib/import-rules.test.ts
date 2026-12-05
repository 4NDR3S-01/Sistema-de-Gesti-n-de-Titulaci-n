import { describe, expect, it } from "vitest";
import { cellText, digits, parseTime, parseWeekday, previewClasses, previewStudents, previewTeachers } from "@/lib/import-rules";

describe("lectura de celdas", () => {
  it("entiende horas, días, cédulas sin cero y enlaces de correo", () => {
    expect(parseTime("7")).toBe("07:00");
    expect(parseTime("7:30")).toBe("07:30");
    expect(parseTime("07h00")).toBe("07:00");
    expect(parseTime("0.375")).toBe("09:00");
    expect(parseTime("siete")).toBe("");
    expect(cellText(new Date(Date.UTC(1899, 11, 30, 14, 30)))).toBe("14:30");
    expect(cellText({ text: "a@b.ec", hyperlink: "mailto:a@b.ec" })).toBe("a@b.ec");
    expect(cellText({ richText: [{ text: "Bases " }, { text: "de Datos" }] })).toBe("Bases de Datos");
    expect(parseWeekday("miercoles")).toBe(3);
    expect(parseWeekday("VIE")).toBe(5);
    expect(parseWeekday("5")).toBe(5);
    expect(parseWeekday("sábado")).toBe(0);
    expect(digits("912345678", 10)).toBe("0912345678");
  });
});

describe("vista previa de docentes", () => {
  const existing = [{ name: "Ing. Ana Pérez Loor", email: "ana@uleam.edu.ec" }];
  it("marca nuevos, ya existentes y errores", () => {
    const rows = previewTeachers(
      [
        ["Ing. Luis Mero Vera, Mg.", "Magíster en Software", "luis@uleam.edu.ec"],
        ["ing. ana  pérez loor", "Magíster en Software", ""],
        ["", "", ""],
        ["Ing. Luis Mero Vera, Mg.", "Magíster en Redes", ""],
        ["Ing. Otro Nombre", "Magíster en Redes", "ana@uleam.edu.ec"],
        ["X", "", "no-es-correo"],
      ],
      existing,
    );
    expect(rows.map((row) => [row.line, row.status])).toEqual([
      [2, "new"],
      [3, "skip"],
      [5, "error"],
      [6, "error"],
      [7, "error"],
    ]);
    expect(rows[0].data?.email).toBe("luis@uleam.edu.ec");
    expect(rows[2].messages.join()).toContain("fila 2");
    expect(rows[3].messages.join()).toContain("Ing. Ana Pérez Loor");
  });
});

describe("vista previa de horarios", () => {
  const existing = new Map([["ing. ana pérez loor", [{ id: 1, weekday: 1, start: "07:00", end: "09:00", subject: "Redes" }]]]);
  it("valida docente, horas y cruces con lo guardado y dentro del archivo", () => {
    const rows = previewClasses(
      [
        ["Ing. Ana Pérez Loor", "Lunes", "9", "11", "Bases de Datos"],
        ["Ing. Ana Pérez Loor", "lunes", "07:00", "09:00", "Redes"],
        ["Ing. Ana Pérez Loor", "Lunes", "10:00", "12:00", "Otra"],
        ["Ing. Ana Pérez Loor", "Lunes", "08:00", "10:00", "Choque"],
        ["Ing. Nadie", "Martes", "07:00", "09:00", "X materia"],
        ["Ing. Nuevo Docente", "Sábado", "07:00", "06:00", "Algo"],
      ],
      ["Ing. Ana Pérez Loor", "Ing. Nuevo Docente"],
      existing,
    );
    expect(rows.map((row) => row.status)).toEqual(["new", "skip", "error", "error", "error", "error"]);
    expect(rows[2].messages.join()).toContain("fila 2");
    expect(rows[3].messages.join()).toContain("Se cruza");
    expect(rows[4].messages.join()).toContain("no está en el catálogo");
    expect(rows[0].data?.block).toMatchObject({ weekday: 1, start: "09:00", end: "11:00" });
  });
});

describe("vista previa de estudiantes", () => {
  const careers = [{ id: 7, name: "Software" }];
  const existing = [{ email: "e1312345679@live.uleam.edu.ec", cedula: "1312345679" }];
  it("valida cédula, carrera y correos repetidos; recupera el 0 de la cédula", () => {
    const rows = previewStudents(
      [
        ["912345675", "María José", "Zambrano Vélez", "mj@live.uleam.edu.ec", "software", "8", "a", "2026-2", "2022", "987654321"],
        ["1312345679", "Ya", "Existe", "e1312345679@live.uleam.edu.ec", "Software"],
        ["1234567890", "Mal", "Cedula", "mal@live.uleam.edu.ec", "Software"],
        ["1312345679", "Otro", "Correo", "otro@live.uleam.edu.ec", "Medicina"],
        ["0912345675", "Repite", "Correo", "mj@live.uleam.edu.ec", "Software"],
      ],
      careers,
      existing,
    );
    expect(rows.map((row) => row.status)).toEqual(["new", "skip", "error", "error", "error"]);
    expect(rows[0].data).toMatchObject({ cedula: "0912345675", careerId: 7, parallel: "A", semester: 8, phone: "0987654321" });
    expect(rows[2].messages.join()).toContain("cédula");
    expect(rows[3].messages.join()).toContain("«Medicina» no existe");
    expect(rows[4].messages.join()).toContain("fila 2");
  });
});
