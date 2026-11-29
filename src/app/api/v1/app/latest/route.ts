import { appRelease } from "@/lib/app-release";

/** Última versión de la app Android (público: la app lo consulta antes de iniciar sesión). */
export function GET() {
  return Response.json(
    { ...appRelease, pageUrl: "/app" },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
