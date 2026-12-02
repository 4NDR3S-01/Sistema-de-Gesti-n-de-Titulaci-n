import { fail, handler, ok, readJson, requireApiUser } from "@/lib/api/http";
import { removePushDevice, savePushDevice } from "@/lib/push";

const validToken = (value: unknown): value is string =>
  typeof value === "string" && value.length >= 20 && value.length <= 512 && /^[\w:.\-]+$/.test(value);

/** La app registra el teléfono para recibir notificaciones push. */
export const POST = handler(async (request: Request) => {
  const user = await requireApiUser(request);
  if (user instanceof Response) return user;
  const body = await readJson(request);
  if (!validToken(body.token)) return fail({ status: 422, code: "invalid_token", message: "El token del teléfono no es válido." });
  await savePushDevice(user.id, body.token, body.platform === "ios" ? "ios" : "android");
  return ok();
});

/** Al cerrar sesión, el teléfono deja de recibir notificaciones de esa cuenta. */
export const DELETE = handler(async (request: Request) => {
  const user = await requireApiUser(request);
  if (user instanceof Response) return user;
  // El token llega en la URL (?token=) o en el cuerpo.
  const token = new URL(request.url).searchParams.get("token") ?? (await readJson(request)).token;
  if (validToken(token)) await removePushDevice(user.id, token);
  return ok();
});
