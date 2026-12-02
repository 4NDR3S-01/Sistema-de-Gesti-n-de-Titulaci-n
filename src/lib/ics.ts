/**
 * Calendarios en formato iCalendar (RFC 5545): los entienden Google Calendar, Outlook y el
 * calendario del teléfono. Sirve para el botón «Agregar a mi calendario», el adjunto del correo
 * y la suscripción que se actualiza sola.
 */

/** Las defensas duran 1 hora. */
export const DEFENSE_MINUTES = 60;

/** Ecuador continental: UTC−5 todo el año (sin horario de verano). */
const ECUADOR_OFFSET_HOURS = 5;

export type DefenseLike = {
  id: number;
  defenseDate: string; // AAAA-MM-DD
  defenseTime: string; // HH:MM
  place: string;
  title: string;
  studentName: string;
  members: string[];
};

type CalendarEvent = { uid: string; start: Date; end: Date; summary: string; location: string; description: string; url: string };

const escapeText = (value: string) =>
  value.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replace(/\r?\n/g, "\\n");

const utcStamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Pliega una línea a 75 octetos como pide el estándar (las tildes ocupan más de un octeto). */
function fold(line: string): string {
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74; // las líneas siguientes empiezan con un espacio
    if (Buffer.byteLength(current + char) > limit) {
      parts.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** La defensa como evento: hora local de Ecuador convertida a UTC, 1 hora. */
export function defenseEvent(defense: DefenseLike, base: string): CalendarEvent {
  const [y, m, d] = defense.defenseDate.split("-").map(Number);
  const [hh, mm] = defense.defenseTime.slice(0, 5).split(":").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, hh + ECUADOR_OFFSET_HOURS, mm));
  return {
    uid: `defensa-${defense.id}@titulacion`,
    start,
    end: new Date(start.getTime() + DEFENSE_MINUTES * 60_000),
    summary: `Defensa: ${defense.studentName}`,
    location: defense.place,
    description: [`Tema: ${defense.title}`, `Tribunal: ${defense.members.join(", ")}`].join("\n"),
    url: `${base}/registro-pat-2`,
  };
}

export function buildCalendar(name: string, events: CalendarEvent[], now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gestion de Titulacion//Defensas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:America/Guayaquil",
    // Sugerencia para quienes se suscriben: volver a consultar cada 3 horas.
    "REFRESH-INTERVAL;VALUE=DURATION:PT3H",
    "X-PUBLISHED-TTL:PT3H",
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${utcStamp(event.start)}`,
      `DTEND:${utcStamp(event.end)}`,
      `SUMMARY:${escapeText(event.summary)}`,
      `LOCATION:${escapeText(event.location)}`,
      `DESCRIPTION:${escapeText(event.description)}`,
      `URL:${event.url}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Defensa en 1 día",
      "TRIGGER:-P1D",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** Defensa guardada (fila de tribunales) al formato del calendario. */
export function fromTribunalRow(row: {
  id: number;
  defense_date: string;
  defense_time: string;
  place: string;
  title: string;
  student_name: string;
  tutor: string;
  president: string;
  member_one: string;
  member_two: string;
}): DefenseLike {
  return {
    id: row.id,
    defenseDate: String(row.defense_date).slice(0, 10),
    defenseTime: String(row.defense_time).slice(0, 5),
    place: row.place,
    title: row.title,
    studentName: row.student_name,
    members: [`Presidente/a: ${row.president}`, row.member_one, row.member_two, `Tutor/a: ${row.tutor}`],
  };
}
