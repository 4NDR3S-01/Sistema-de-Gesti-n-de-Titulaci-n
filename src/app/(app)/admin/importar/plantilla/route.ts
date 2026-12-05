import { requireUser } from "@/lib/current-user";
import { listCareers } from "@/lib/data/catalogs";
import { buildTemplate } from "@/lib/excel-import";

/** Descarga la plantilla de importación con las carreras activas en su lista desplegable. */
export async function GET() {
  await requireUser(["ADMIN"]);
  const careers = await listCareers({ onlyActive: true });
  const file = await buildTemplate(careers.map((career) => career.name));
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-importacion-uleam.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
