import { staffRoles } from "@/lib/auth-roles";
import { fail, handler, ok, readJson, requireApiUser } from "@/lib/api/http";
import { saveDraft } from "@/lib/services/tribunals";

/** Guarda el borrador del tribunal de un tema: { registrationId, defenseDate?, defenseTime?, place?, tutor?, … }. */
export const POST = handler(async (request: Request) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const result = await saveDraft(user, await readJson(request));
  return result.ok ? ok({ ok: true }) : fail(result);
});
