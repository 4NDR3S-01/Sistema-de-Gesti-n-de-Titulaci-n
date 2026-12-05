import { requireUser } from "@/lib/current-user";
import { listCareers } from "@/lib/data/catalogs";
import { buildTemplate } from "@/lib/excel-import";
import { isImportGroup } from "@/lib/import-rules";

/** Descarga la plantilla de importación con las carreras activas en su lista desplegable. */
export async function GET(request: Request) {
  await requireUser(["ADMIN"]);
  const tipo = new URL(request.url).searchParams.get("tipo");
  const group = isImportGroup(tipo) ? tipo : "estudiantes";
  const careers = await listCareers({ onlyActive: true });
  const file = await buildTemplate(careers.map((career) => career.name), group);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="plantilla-${group}-uleam.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
