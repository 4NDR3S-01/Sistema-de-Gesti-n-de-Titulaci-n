import { staffRoles } from "@/lib/auth-roles";
import { fail, handler, ok, requireApiUser } from "@/lib/api/http";
import { firstFree } from "@/lib/services/tribunals";

/** Primera hora libre: ?docente=…&docente=…&lugar=…&registro=…&desde=AAAA-MM-DD */
export const GET = handler(async (request: Request) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const params = new URL(request.url).searchParams;
  const result = await firstFree(user, {
    people: params.getAll("docente").filter(Boolean),
    place: params.get("lugar"),
    registrationId: Number(params.get("registro")) || undefined,
    from: params.get("desde"),
  });
  return result.ok ? ok({ slot: result.data }) : fail(result);
});
