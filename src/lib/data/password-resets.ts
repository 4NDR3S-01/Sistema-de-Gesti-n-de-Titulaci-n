import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { query, withTransaction } from "@/lib/db";

/** Minutos que dura el enlace del correo. */
export const RESET_MINUTES = 30;
/** Enlaces que se pueden pedir por cuenta en una hora (evita llenar el correo de alguien). */
export const RESETS_PER_HOUR = 3;

const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

export async function recentResets(userId: number): Promise<number> {
  const [row] = await query<{ n: string }>(
    "SELECT count(*) AS n FROM password_resets WHERE user_id = $1 AND created_at > now() - interval '1 hour'",
    [userId],
  );
  return Number(row?.n ?? 0);
}

/** Crea un enlace nuevo y anula los anteriores sin usar. Devuelve el token (solo viaja en el correo). */
export async function createReset(userId: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await withTransaction(async (client) => {
    await client.query("UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [userId]);
    await client.query(`INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))`, [
      userId,
      hashOf(token),
      RESET_MINUTES,
    ]);
  });
  return token;
}

export type ResetOwner = { userId: number; name: string; email: string };

/** Dueño de un enlace vigente (sin usar y sin vencer), o null. */
export async function findValidReset(token: string): Promise<ResetOwner | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const [row] = await query<{ user_id: number; name: string; email: string }>(
    `SELECT u.id AS user_id, u.name, u.email FROM password_resets r JOIN users u ON u.id = r.user_id
     WHERE r.token_hash = $1 AND r.used_at IS NULL AND r.expires_at > now() AND u.is_active`,
    [hashOf(token)],
  );
  return row ? { userId: row.user_id, name: row.name, email: row.email } : null;
}

/**
 * Cambia la contraseña con el enlace y lo marca usado en la misma transacción (dos pestañas no
 * pueden usarlo dos veces). Cierra las sesiones abiertas y la app subiendo token_version.
 */
export async function consumeReset(token: string, password: string): Promise<ResetOwner | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const passwordHash = await bcrypt.hash(password, 12);
  return withTransaction(async (client) => {
    const { rows } = await client.query<{ user_id: number }>(
      `SELECT r.user_id FROM password_resets r JOIN users u ON u.id = r.user_id
       WHERE r.token_hash = $1 AND r.used_at IS NULL AND r.expires_at > now() AND u.is_active
       FOR UPDATE OF r`,
      [hashOf(token)],
    );
    if (!rows.length) return null;
    const userId = rows[0].user_id;
    await client.query("UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [userId]);
    const updated = await client.query<{ name: string; email: string }>(
      "UPDATE users SET password_hash = $1, token_version = token_version + 1, updated_at = now() WHERE id = $2 RETURNING name, email",
      [passwordHash, userId],
    );
    return { userId, name: updated.rows[0].name, email: updated.rows[0].email };
  });
}
