import { NextResponse } from "next/server";
import { handler, requireApiUser } from "@/lib/api/http";
import { getSyncVersion } from "@/lib/data/sync";

export const dynamic = "force-dynamic";

/** Versión de los datos: la web y la app la consultan cada pocos segundos y recargan si cambió. */
export const GET = handler(async (request: Request) => {
  const user = await requireApiUser(request);
  if (user instanceof Response) return user;
  return NextResponse.json({ version: await getSyncVersion() }, { headers: { "Cache-Control": "no-store" } });
});
