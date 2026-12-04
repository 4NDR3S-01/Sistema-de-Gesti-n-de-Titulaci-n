import "server-only";
import { createHash } from "node:crypto";
import { query } from "@/lib/db";

const WINDOW_SECONDS = 15 * 60;
const MAX_BY_ACCOUNT = 7;
const MAX_BY_IP = 30;

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function loginAccountKey(accountId: number | undefined, identifier: string): string {
  return accountId === undefined
    ? `id:${hash(identifier)}`
    : `user:${hash(String(accountId))}`;
}

/** Lee la IP solo si el proxy de confianza fija las cabeceras. */
export function clientIp(request: Request): string | undefined {
  if (process.env.TRUST_PROXY !== "true") return undefined;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean);
  return forwarded?.at(-1);
}

function keys(accountKey: string, request: Request): string[] {
  const ip = clientIp(request);
  return ip ? [`ip:${hash(ip)}`, accountKey] : [accountKey];
}

export async function getLoginRateLimitStatus(accountKey: string, request: Request): Promise<{
  blocked: boolean;
  waitSeconds: number;
}> {
  const [row] = await query<{ wait_seconds: number }>(
    `SELECT COALESCE(CEIL(EXTRACT(EPOCH FROM MAX(expires_at - statement_timestamp()))), 0)::int AS wait_seconds
     FROM login_attempts
     WHERE attempt_key = ANY($1::text[])
       AND expires_at > statement_timestamp()
       AND failures >= CASE WHEN attempt_key LIKE 'ip:%' THEN $2::int ELSE $3::int END`,
    [keys(accountKey, request), MAX_BY_IP, MAX_BY_ACCOUNT],
  );
  return { blocked: row.wait_seconds > 0, waitSeconds: row.wait_seconds };
}

export async function recordFailedLogin(accountKey: string, request: Request): Promise<void> {
  await query(
    `INSERT INTO login_attempts (attempt_key, failures, expires_at)
     SELECT key, 1, statement_timestamp() + make_interval(secs => $2)
     FROM unnest($1::text[]) AS attempts(key)
     ORDER BY key
     ON CONFLICT (attempt_key) DO UPDATE SET
       failures = CASE WHEN login_attempts.expires_at <= statement_timestamp() THEN 1
         ELSE login_attempts.failures + 1 END,
       expires_at = CASE WHEN login_attempts.expires_at <= statement_timestamp() THEN EXCLUDED.expires_at
         ELSE login_attempts.expires_at END`,
    [keys(accountKey, request), WINDOW_SECONDS],
  );

  // Retira registros expirados sin esperar por filas que otra solicitud está actualizando.
  await query(
    `DELETE FROM login_attempts WHERE attempt_key IN (
       SELECT attempt_key FROM login_attempts WHERE expires_at <= statement_timestamp()
       ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
     )`,
  );
}

export async function clearSuccessfulLogin(accountKey: string): Promise<void> {
  // Los intentos de otros usuarios del mismo origen se siguen contabilizando.
  await query(
    `DELETE FROM login_attempts WHERE attempt_key = $1
     AND (failures < $2 OR expires_at <= statement_timestamp())`,
    [accountKey, MAX_BY_ACCOUNT],
  );
}

/** Quien recuperó su contraseña por correo demostró ser el dueño: se levanta el bloqueo de su cuenta. */
export async function clearAccountLock(accountKey: string): Promise<void> {
  await query("DELETE FROM login_attempts WHERE attempt_key = $1", [accountKey]);
}
