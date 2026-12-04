import * as Calendar from "expo-calendar/legacy";
import * as SecureStore from "expo-secure-store";
import type { StudentDefense } from "@/lib/types";

/**
 * La defensa en el calendario del teléfono. La app crea el evento y recuerda su id: si secretaría
 * cambia la fecha, la hora, el lugar o el tribunal, lo actualiza; si anula la convocatoria, lo borra.
 * Se sincroniza cada vez que la app carga la defensa (al abrirla o al tocar la notificación).
 */

const KEY = "defense-calendar-event";
const MINUTES = 60;

type Saved = { eventId: string; signature: string };

type Scheduled = { title: string; defense: NonNullable<StudentDefense["defense"]> };

function scheduled(data: StudentDefense | null): Scheduled | null {
  if (!data?.defense || (data.stage !== "SCHEDULED" && data.stage !== "DONE")) return null;
  return { title: data.registration?.title ?? "", defense: data.defense };
}

/** Lo que, si cambia, obliga a actualizar el evento. */
const signatureOf = ({ title, defense }: Scheduled) =>
  [defense.startsAt, defense.place, title, ...defense.people.map((person) => `${person.role}:${person.name}`)].join("|");

function details({ title, defense }: Scheduled): Omit<Partial<Calendar.Event>, "id"> {
  const start = new Date(defense.startsAt);
  return {
    title: `Defensa de titulación: ${title}`.trim(),
    startDate: start,
    endDate: new Date(start.getTime() + MINUTES * 60_000),
    location: defense.place,
    notes: `Tribunal:\n${defense.people.map((person) => `${person.role}: ${person.name}`).join("\n")}\n\nSe actualiza desde la app Titulación ULEAM.`,
    timeZone: "America/Guayaquil",
    // Se muestra como «Ocupado» en el calendario.
    availability: Calendar.Availability.BUSY,
    alarms: [{ relativeOffset: -24 * 60 }, { relativeOffset: -60 }],
  };
}

async function read(): Promise<Saved | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

const save = (saved: Saved) => SecureStore.setItemAsync(KEY, JSON.stringify(saved));
const forget = () => SecureStore.deleteItemAsync(KEY);

/** Al cerrar sesión: el evento se queda en el calendario, pero ya no se sincroniza. */
export const stopSyncingPhoneCalendar = forget;

/** ¿La app ya puso la defensa en el calendario del teléfono? */
export async function isInPhoneCalendar(): Promise<boolean> {
  return Boolean(await read());
}

/** Calendario donde escribir: el principal de la cuenta (Google, Samsung…) que admita cambios. */
async function writableCalendar(): Promise<Calendar.Calendar | null> {
  const calendars = (await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)).filter((calendar) => calendar.allowsModifications);
  return (
    calendars.find((calendar) => calendar.isPrimary && calendar.source?.type === "com.google") ??
    calendars.find((calendar) => calendar.isPrimary) ??
    calendars.find((calendar) => calendar.accessLevel === Calendar.CalendarAccessLevel.OWNER) ??
    calendars[0] ??
    null
  );
}

/**
 * Agrega la defensa al calendario del teléfono. Devuelve el nombre del calendario usado, o null si
 * no hay permiso o no hay un calendario donde escribir (entonces la pantalla usa el método manual).
 */
export async function addToPhoneCalendar(data: StudentDefense): Promise<string | null> {
  const current = scheduled(data);
  if (!current) return null;
  const { granted } = await Calendar.requestCalendarPermissionsAsync();
  if (!granted) return null;
  const calendar = await writableCalendar();
  if (!calendar) return null;

  const saved = await read();
  if (saved) {
    try {
      await Calendar.updateEventAsync(saved.eventId, details(current));
      await save({ eventId: saved.eventId, signature: signatureOf(current) });
      return calendar.title;
    } catch {
      // El estudiante borró el evento a mano: se crea de nuevo.
    }
  }
  const eventId = await Calendar.createEventAsync(calendar.id, details(current));
  await save({ eventId, signature: signatureOf(current) });
  return calendar.title;
}

export type SyncResult = "none" | "unchanged" | "updated" | "removed";

/**
 * Pone el evento al día con lo que dice el servidor. No pide permisos: si el estudiante los quitó
 * o borró el evento, simplemente deja de sincronizar.
 */
export async function syncPhoneCalendar(data: StudentDefense | null): Promise<SyncResult> {
  const saved = await read();
  if (!saved) return "none";
  const { granted } = await Calendar.getCalendarPermissionsAsync();
  if (!granted) {
    await forget();
    return "none";
  }
  const current = scheduled(data);
  try {
    if (!current) {
      await Calendar.deleteEventAsync(saved.eventId);
      await forget();
      return "removed";
    }
    if (saved.signature === signatureOf(current)) return "unchanged";
    await Calendar.updateEventAsync(saved.eventId, details(current));
    await save({ eventId: saved.eventId, signature: signatureOf(current) });
    return "updated";
  } catch {
    // El evento ya no existe en el teléfono.
    await forget();
    return "none";
  }
}
