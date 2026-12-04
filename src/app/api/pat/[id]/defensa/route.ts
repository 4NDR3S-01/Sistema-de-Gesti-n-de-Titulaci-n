import { fail, getRequestUser, handler } from "@/lib/api/http";
import { isMemberUser } from "@/lib/data/pat";
import { getTribunalByRegistration } from "@/lib/data/tribunals";
import { buildCalendar, defenseEvent, fromTribunalRow } from "@/lib/ics";
import { appUrl } from "@/lib/mail";

/** «Agregar a mi calendario»: la defensa del registro como archivo .ics (integrantes y personal). */
export const GET = handler(async (request: Request, ctx: RouteContext<"/api/pat/[id]/defensa">) => {
  const { id } = await ctx.params;
  const registrationId = Number(id);
  const user = await getRequestUser(request);
  if (!user) return fail({ status: 401, code: "unauthorized", message: "Inicia sesión para descargar tu defensa." });
  if (user.role === "STUDENT" && !(await isMemberUser(registrationId, user.id))) {
    return fail({ status: 403, code: "forbidden", message: "No tienes acceso a esta defensa." });
  }
  const row = await getTribunalByRegistration(registrationId);
  if (!row) return fail({ status: 404, code: "not_found", message: "Este registro aún no tiene defensa programada." });
  return new Response(buildCalendar("Defensa de titulación", [defenseEvent(fromTribunalRow(row), appUrl())]), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="defensa-${registrationId}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
});
