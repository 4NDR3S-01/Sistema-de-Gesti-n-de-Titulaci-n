import { fail, getRequestUser, handler } from "@/lib/api/http";
import { getPatDetail, getScanFile } from "@/lib/data/pat";
import { copyFor } from "@/lib/pat-access";

/**
 * Formato escaneado de un integrante. Mismas reglas que el PDF (../pdf/route.ts): cada
 * estudiante ve solo el suyo; el personal elige el integrante con ?integrante= y no ve borradores.
 * ?descargar=1 lo entrega como descarga; si no, se muestra en el navegador.
 */
export const GET = handler(async (request: Request, ctx: RouteContext<"/api/pat/[id]/escaneado">) => {
  const { id } = await ctx.params;
  const registrationId = Number(id);
  const user = await getRequestUser(request);
  if (!user) return fail({ status: 401, code: "unauthorized", message: "Inicia sesión para ver el formato." });
  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    return fail({ status: 404, code: "not_found", message: "Registro no encontrado." });
  }

  const detail = await getPatDetail(registrationId);
  if (!detail) return fail({ status: 404, code: "not_found", message: "Registro no encontrado." });
  const params = new URL(request.url).searchParams;
  const copy = copyFor(detail.members, detail.registration.status, user, params.get("integrante"));
  if (!copy.ok) return fail(copy);

  const file = await getScanFile(registrationId, copy.studentId);
  if (!file) return fail({ status: 404, code: "not_found", message: "Este integrante no subió un formato escaneado." });

  const safeName = file.file_name.replace(/[^\w.\- ]+/g, "_");
  return new Response(new Uint8Array(file.content), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${params.get("descargar") === "1" ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
