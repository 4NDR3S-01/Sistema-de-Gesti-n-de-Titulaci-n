import { readFile } from "node:fs/promises";
import path from "node:path";
import { staffRoles } from "@/lib/auth-roles";
import { fail, handler, requireApiUser } from "@/lib/api/http";
import { getTribunalMemoSource } from "@/lib/data/tribunal-memo";
import { buildTribunalMemo, teacherLine } from "@/lib/tribunal-memo";

const TEMPLATE = path.join(process.cwd(), "src/lib/templates/convocatoria-defensa.docx");
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const todayInEcuador = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());

/**
 * Memorándum de convocatoria a la defensa en Word, con la plantilla de la comisión académica.
 * Los datos del tribunal salen del sistema; los del memorándum (número, fecha, firma y quién
 * lo elaboró) llegan en la URL: ?numero=…&fecha=AAAA-MM-DD&firma=…&cargo=…&carrera=…&elaborado=…
 */
export const GET = handler(async (request: Request, ctx: RouteContext<"/api/v1/tribunals/[id]/convocatoria">) => {
  const user = await requireApiUser(request, staffRoles);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  const tribunalId = Number(id);
  if (!Number.isInteger(tribunalId) || tribunalId <= 0) {
    return fail({ status: 404, code: "not_found", message: "Tribunal no encontrado." });
  }

  const params = new URL(request.url).searchParams;
  const text = (key: string) => (params.get(key) ?? "").trim().slice(0, 200);
  const number = text("numero");
  const memoDate = text("fecha") || todayInEcuador();
  if (!number) return fail({ status: 400, code: "invalid", message: "Escribe el número del memorándum." });
  if (!ISO_DATE.test(memoDate)) return fail({ status: 400, code: "invalid", message: "La fecha del memorándum no es válida." });

  const source = await getTribunalMemoSource(tribunalId);
  if (!source) return fail({ status: 404, code: "not_found", message: "Tribunal no encontrado." });
  const { defense_date, defense_time, place, president, member_one, member_two, tutor } = source;
  if (!defense_date || !defense_time || !place || !president || !member_one || !member_two || !tutor) {
    return fail({
      status: 409,
      code: "incomplete",
      message: "Completa fecha, hora, lugar, presidente, miembros y tutor antes de generar la convocatoria.",
    });
  }

  const line = (name: string) => teacherLine(name, source.titles[name.trim().replace(/\s+/g, " ").toLowerCase()]);
  const docx = buildTribunalMemo(await readFile(TEMPLATE), {
    number,
    memoDate,
    president: line(president),
    memberOne: line(member_one),
    memberTwo: line(member_two),
    tutor: line(tutor),
    students: source.students,
    career: source.career,
    title: source.title,
    defenseDate: defense_date,
    defenseTime: defense_time,
    place,
    signerName: text("firma"),
    signerRole: text("cargo"),
    signerCareer: text("carrera"),
    preparedBy: text("elaborado"),
  });

  const who = source.students.map((student) => student.lastname).join(" - ") || `tribunal-${tribunalId}`;
  const name = `Convocatoria ${number} - ${who}.docx`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.\- ]+/g, "");
  return new Response(new Uint8Array(docx), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
