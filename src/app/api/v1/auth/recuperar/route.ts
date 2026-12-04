import { fail, handler, ok, readJson } from "@/lib/api/http";
import { requestPasswordReset } from "@/lib/services/password-reset";

/**
 * La app pide el enlace para recuperar la contraseña: { "identifier": correo institucional o cédula }.
 * Responde lo mismo exista o no la cuenta. La contraseña nueva se elige en la web, desde el correo.
 */
export const POST = handler(async (request: Request) => {
  const result = await requestPasswordReset(await readJson(request));
  return result.ok ? ok(result.data) : fail(result);
});
