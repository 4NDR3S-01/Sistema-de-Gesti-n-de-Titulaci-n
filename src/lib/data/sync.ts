import "server-only";
import { query } from "@/lib/db";

/**
 * Número que sube cada vez que cambia algo en la base (lo mueve un trigger, migración 023).
 * Las pantallas abiertas lo consultan y recargan sus datos solo cuando cambia.
 */
export async function getSyncVersion(): Promise<string> {
  const rows = await query<{ version: string }>(
    "SELECT (CASE WHEN is_called THEN last_value ELSE 0 END)::text AS version FROM sync_version",
  );
  return rows[0]?.version ?? "0";
}
