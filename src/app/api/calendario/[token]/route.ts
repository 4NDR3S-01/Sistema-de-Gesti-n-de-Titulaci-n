import { handler } from "@/lib/api/http";
import { tribunalsForCalendarToken } from "@/lib/data/tribunals";
import { buildCalendar, defenseEvent, fromTribunalRow } from "@/lib/ics";
import { appUrl } from "@/lib/mail";

/**
 * Suscripción de calendario (Google Calendar «Desde URL», Outlook «Desde Internet»): el enlace
 * privado /api/calendario/<token>.ics devuelve las defensas de esa persona y se actualiza solo.
 * No pide sesión (los calendarios no la envían); el token es aleatorio y secreto.
 */
export const GET = handler(async (_request: Request, ctx: RouteContext<"/api/calendario/[token]">) => {
  const { token } = await ctx.params;
  const found = await tribunalsForCalendarToken(token.replace(/\.ics$/i, ""));
  if (!found) return new Response("Calendario no encontrado.", { status: 404 });
  const ics = buildCalendar(
    `Defensas de titulación · ${found.owner}`,
    found.rows.map((row) => defenseEvent(fromTribunalRow(row), appUrl())),
  );
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="defensas.ics"',
      "Cache-Control": "private, max-age=900",
      "X-Robots-Tag": "noindex",
    },
  });
});
