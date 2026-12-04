import { staffRoles } from "@/lib/auth-roles";
import { fail, handler, ok, readJson, requireApiUser } from "@/lib/api/http";
import { revertApprovalOf } from "@/lib/services/staff";

/** Deshace una aprobación hecha por error: { "reason": "..." }. No se puede si ya tiene tribunal. */
export const POST = handler(async (request: Request, ctx: RouteContext<"/api/v1/registrations/[id]/revert">) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const result = await revertApprovalOf(user, Number(id), await readJson(request));
  return result.ok ? ok() : fail(result);
});
