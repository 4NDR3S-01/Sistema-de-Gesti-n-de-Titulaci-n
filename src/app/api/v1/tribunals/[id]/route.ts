import { staffRoles } from "@/lib/auth-roles";
import { fail, handler, ok, readJson, requireApiUser } from "@/lib/api/http";
import { removeTribunal, rescheduleById } from "@/lib/services/tribunals";

/** Reprograma una convocatoria publicada (fecha, hora, lugar y docentes). */
export const PATCH = handler(async (request: Request, ctx: RouteContext<"/api/v1/tribunals/[id]">) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const result = await rescheduleById(user, Number(id), await readJson(request));
  return result.ok ? ok() : fail(result);
});

/** Anula la convocatoria (avisa al estudiante) o descarta el borrador. */
export const DELETE = handler(async (request: Request, ctx: RouteContext<"/api/v1/tribunals/[id]">) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const result = await removeTribunal(user, Number(id));
  return result.ok ? ok(result.data) : fail(result);
});
