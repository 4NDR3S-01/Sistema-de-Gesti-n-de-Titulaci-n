import { handler, ok, requireApiUser } from "@/lib/api/http";
import { getStudentDefense } from "@/lib/services/defense";

/** «Mi defensa» del estudiante (la app y la web usan los mismos datos). */
export const GET = handler(async (request: Request) => {
  const user = await requireApiUser(request, ["STUDENT"]);
  if (user instanceof Response) return user;
  return ok(await getStudentDefense(user));
});
