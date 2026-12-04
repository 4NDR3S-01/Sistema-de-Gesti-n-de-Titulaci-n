/**
 * Lógica de «Mi defensa» sin base de datos: enlaces para agregarla a Google Calendar u Outlook,
 * «Cómo llegar» y si secretaría la cambió (se deduce de los eventos del registro).
 */
import { defenseEvent, type DefenseLike } from "@/lib/ics";

const compact = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const iso = (date: Date) => date.toISOString().replace(/\.\d{3}/, "");

/** Enlaces que abren el evento ya lleno en Google Calendar o en Outlook (Microsoft 365). */
export function calendarLinks(defense: DefenseLike): { google: string; outlook: string } {
  const event = defenseEvent(defense, "");
  const subject = `Defensa de titulación: ${defense.title}`;
  const details = `Tema: ${defense.title}\nTribunal: ${defense.members.join(", ")}`;

  const google = new URL("https://calendar.google.com/calendar/render");
  google.searchParams.set("action", "TEMPLATE");
  google.searchParams.set("text", subject);
  google.searchParams.set("dates", `${compact(event.start)}/${compact(event.end)}`);
  google.searchParams.set("location", defense.place);
  google.searchParams.set("details", details);
  google.searchParams.set("ctz", "America/Guayaquil");

  const outlook = new URL("https://outlook.office.com/calendar/0/deeplink/compose");
  outlook.searchParams.set("path", "/calendar/action/compose");
  outlook.searchParams.set("rru", "addevent");
  outlook.searchParams.set("subject", subject);
  outlook.searchParams.set("startdt", iso(event.start));
  outlook.searchParams.set("enddt", iso(event.end));
  outlook.searchParams.set("location", defense.place);
  outlook.searchParams.set("body", details);

  return { google: google.toString(), outlook: outlook.toString() };
}

/** «Cómo llegar»: busca el lugar en Google Maps dentro de la universidad. */
export function mapsLink(place: string): string {
  const url = new URL("https://www.google.com/maps/search/");
  url.searchParams.set("api", "1");
  url.searchParams.set("query", `${place}, ULEAM, Manta`);
  return url.toString();
}

type EventLike = { type: string; detail: string | null; created_at: string };
export type DefenseChange = { before: { date: string; time: string; place: string }; changedAt: string };

/** Detalle de TRIBUNAL_ASSIGNED: «AAAA-MM-DD HH:MM, lugar» (el lugar puede tener comas). */
function parseAssigned(detail: string | null) {
  const match = detail?.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})(?::\d{2})?, ([\s\S]+)$/);
  return match ? { date: match[1], time: match[2], place: match[3] } : null;
}

const SCHEDULED = new Set(["TRIBUNAL_ASSIGNED", "TRIBUNAL_RESCHEDULED"]);

/**
 * Si la convocatoria vigente cambió (secretaría la reprogramó, o la anuló y volvió a asignar),
 * devuelve cómo estaba antes y cuándo cambió.
 */
export function defenseChange(events: EventLike[]): DefenseChange | null {
  const ordered = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const assigned = ordered.filter((event) => SCHEDULED.has(event.type));
  const last = ordered.filter((event) => SCHEDULED.has(event.type) || event.type === "TRIBUNAL_REMOVED").at(-1);
  if (assigned.length < 2 || !last || last.type === "TRIBUNAL_REMOVED") return null;
  const before = parseAssigned(assigned.at(-2)!.detail);
  const now = parseAssigned(last.detail);
  if (!before || !now) return null;
  if (before.date === now.date && before.time === now.time && before.place === now.place) return null;
  return { before, changedAt: last.created_at };
}
