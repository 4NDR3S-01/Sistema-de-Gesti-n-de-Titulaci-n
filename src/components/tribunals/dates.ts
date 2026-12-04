/** Fechas AAAA-MM-DD en español, sin depender de la zona horaria del navegador. */
export function dayLabel(date: string | undefined, options: Intl.DateTimeFormatOptions): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("es-EC", { ...options, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).replace(/\.$/, "");
}

export const longDay = (date: string) => {
  const text = dayLabel(date, { weekday: "long", day: "numeric", month: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
};
