import { fail, getRequestUser, handler } from "@/lib/api/http";
import { getPatDetail } from "@/lib/data/pat";
import { copyFor } from "@/lib/pat-access";
import { patDocumentData } from "@/lib/pat-document-data";
import { buildPatPdf } from "@/lib/pat-pdf";

/**
 * Formato PAT-04-F-002 en PDF de un integrante: cada estudiante presenta el suyo (Nota 2 del
 * formato) y solo ve su copia. El personal elige el integrante con ?integrante=<id del estudiante>
 * (por defecto, el autor) y no ve borradores. ?firmas=0 lo genera sin firmas (para firmar a mano).
 * ?descargar=1 lo entrega como descarga; si no, se muestra en el navegador.
 */
export const GET = handler(async (request: Request, ctx: RouteContext<"/api/pat/[id]/pdf">) => {
  const { id } = await ctx.params;
  const registrationId = Number(id);
  const user = await getRequestUser(request);
  if (!user) return fail({ status: 401, code: "unauthorized", message: "Inicia sesión para descargar el formato." });
  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    return fail({ status: 404, code: "not_found", message: "Registro no encontrado." });
  }

  const detail = await getPatDetail(registrationId);
  if (!detail) return fail({ status: 404, code: "not_found", message: "Registro no encontrado." });
  const params = new URL(request.url).searchParams;
  const copy = copyFor(detail.members, detail.registration.status, user, params.get("integrante"));
  if (!copy.ok) return fail(copy);

  const withSignatures = params.get("firmas") !== "0";
  const pdf = buildPatPdf(patDocumentData(detail, { withSignatures, studentId: copy.studentId }));
  const owner = detail.members.find((member) => member.student_id === copy.studentId);
  const who = owner ? `_${owner.lastname.split(" ")[0]}` : "";
  const name = `PAT-04-F-002_registro-${registrationId}${who}${withSignatures ? "" : "_para-firmar"}.pdf`
    .normalize("NFD")
    .replace(/[^\w.\-]+/g, "");
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${params.get("descargar") === "1" ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
