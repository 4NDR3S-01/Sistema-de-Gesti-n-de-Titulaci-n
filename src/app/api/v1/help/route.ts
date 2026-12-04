import { handler, ok, requireApiUser } from "@/lib/api/http";
import { SUPPORT_EMAIL, helpFor } from "@/lib/help";

/** Preguntas frecuentes del rol de quien consulta (las mismas de la página «Ayuda» de la web). */
export const GET = handler(async (request: Request) => {
  const user = await requireApiUser(request);
  if (user instanceof Response) return user;
  return ok({ topics: helpFor(user.role), supportEmail: SUPPORT_EMAIL });
});
