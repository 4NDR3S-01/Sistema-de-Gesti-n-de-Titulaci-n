import { buildActaPdf } from "@/lib/acta-pdf";
import { fail, getRequestUser, handler } from "@/lib/api/http";
import { actaContext, getGradingRules, resultsOfStudent } from "@/lib/data/defense-results";
import { resultForActa } from "@/lib/services/defense-results";

/**
 * Acta de defensa en PDF de un resultado. La ven secretaría, administración y el propio estudiante.
 * ?descargar=1 la entrega como descarga; si no, se muestra en el navegador.
 */
export const GET = handler(async (request: Request, ctx: RouteContext<"/api/actas/[id]">) => {
  const { id } = await ctx.params;
  const user = await getRequestUser(request);
  if (!user) return fail({ status: 401, code: "unauthorized", message: "Inicia sesión para ver el acta." });
  const found = await resultForActa(user, Number(id));
  if (!found.ok) return fail(found);
  const result = found.data;
  const [context, rules, history] = await Promise.all([
    actaContext(result.registration_id, result.student_id),
    getGradingRules(),
    resultsOfStudent(result.student_id),
  ]);
  if (!context) return fail({ status: 404, code: "not_found", message: "Acta no encontrada." });
  const used = history.filter((item) => item.attempt <= result.attempt && (item.outcome === "FAILED" || item.outcome === "ABSENT")).length;
  const pdf = buildActaPdf(result, context, used < rules.maxAttempts);
  const name = `${result.acta_number}_${context.student.split(" ").slice(-2).join("-")}.pdf`.normalize("NFD").replace(/[^\w.\-]+/g, "");
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${new URL(request.url).searchParams.get("descargar") === "1" ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
