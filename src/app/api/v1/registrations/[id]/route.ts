import { staffRoles } from "@/lib/auth-roles";
import { fail, handler, ok, requireApiUser } from "@/lib/api/http";
import { getPatDetail } from "@/lib/data/pat";
import { getReviewInsights } from "@/lib/services/review";
import { removeRegistration } from "@/lib/services/staff";

/** Detalle de un registro para revisión (los borradores son privados de los estudiantes). */
export const GET = handler(async (request: Request, ctx: RouteContext<"/api/v1/registrations/[id]">) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const detail = await getPatDetail(Number(id));
  if (!detail || detail.registration.status === "DRAFT") {
    return fail({ status: 404, code: "not_found", message: "Registro no encontrado." });
  }
  // `scan` (el primero) lo leen versiones anteriores de la app; `scans` trae uno por integrante.
  return ok({ ...detail, scan: detail.scans[0] ?? null, insights: await getReviewInsights(detail) });
});

/** Administración elimina un registro en cualquier estado. */
export const DELETE = handler(async (request: Request, ctx: RouteContext<"/api/v1/registrations/[id]">) => {
  const user = await requireApiUser(request);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const result = await removeRegistration(user, Number(id));
  return result.ok ? ok() : fail(result);
});
