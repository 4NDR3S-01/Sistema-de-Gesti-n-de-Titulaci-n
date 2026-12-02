import "server-only";
import { createSign } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { query } from "@/lib/db";
import { fcmMessage, type PushNotice } from "@/lib/push-message";

/**
 * Notificaciones push por Firebase Cloud Messaging (gratis en el plan Spark).
 * Credencial: la cuenta de servicio del proyecto de Firebase, en FIREBASE_SERVICE_ACCOUNT
 * (el JSON completo) o FIREBASE_SERVICE_ACCOUNT_FILE (ruta al archivo, para desarrollo).
 * Sin credencial, el sistema funciona igual y no envía. Con PUSH_OUTBOX_FILE (pruebas),
 * las notificaciones se escriben en ese archivo.
 */

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

function serviceAccount(): ServiceAccount | null {
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT
      ?? (process.env.FIREBASE_SERVICE_ACCOUNT_FILE ? readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_FILE, "utf8") : null);
    if (!raw) return null;
    const account = JSON.parse(raw) as ServiceAccount;
    return account.project_id && account.client_email && account.private_key ? account : null;
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT no es un JSON válido de cuenta de servicio");
    return null;
  }
}

let cached: { token: string; expires: number } | null = null;

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

/** Token de acceso OAuth para FCM, firmado con la clave de la cuenta de servicio (dura 1 hora). */
async function accessToken(account: ServiceAccount): Promise<string> {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(account.private_key);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${base64url(signature)}`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`OAuth de Firebase respondió ${response.status}`);
  const data = (await response.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

/** ¿Está configurado el envío? (para mostrarlo en Administración). */
export const pushConfigured = () => Boolean(serviceAccount()) || Boolean(process.env.PUSH_OUTBOX_FILE);

/** Guarda el teléfono del usuario (o lo pasa a este usuario si cambió de cuenta en ese teléfono). */
export async function savePushDevice(userId: number, token: string, platform: "android" | "ios"): Promise<void> {
  await query(
    `INSERT INTO push_devices (token, user_id, platform) VALUES ($1, $2, $3)
     ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = CURRENT_TIMESTAMP`,
    [token, userId, platform],
  );
}

export async function removePushDevice(userId: number, token: string): Promise<void> {
  await query("DELETE FROM push_devices WHERE token = $1 AND user_id = $2", [token, userId]);
}

/** Cuántos teléfonos tiene registrados el usuario (para la prueba de Administración). */
export async function countPushDevices(userId: number): Promise<number> {
  const [row] = await query<{ total: number }>("SELECT COUNT(*)::int AS total FROM push_devices WHERE user_id = $1", [userId]);
  return row?.total ?? 0;
}

/** Envía el aviso a todos los teléfonos de esos usuarios. Nunca lanza. */
export async function sendPush(userIds: number[], notice: PushNotice): Promise<void> {
  const ids = [...new Set(userIds)].filter(Number.isInteger);
  if (ids.length === 0) return;
  try {
    const devices = await query<{ token: string; user_id: number }>(
      "SELECT token, user_id FROM push_devices WHERE user_id = ANY($1::int[])",
      [ids],
    );
    if (devices.length === 0) return;

    const outbox = process.env.PUSH_OUTBOX_FILE;
    if (outbox) {
      for (const device of devices) appendFileSync(outbox, `${JSON.stringify({ userId: device.user_id, ...notice })}\n`);
      return;
    }

    const account = serviceAccount();
    if (!account) return;
    const token = await accessToken(account);
    await Promise.all(
      devices.map(async (device) => {
        const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(fcmMessage(device.token, notice)),
          signal: AbortSignal.timeout(8000),
        });
        // El teléfono desinstaló la app o el token caducó: se olvida.
        if (response.status === 404 || response.status === 400) {
          const detail = await response.text();
          if (/UNREGISTERED|INVALID_ARGUMENT|not a valid FCM registration token/i.test(detail)) {
            await query("DELETE FROM push_devices WHERE token = $1", [device.token]);
          }
        } else if (!response.ok) {
          console.error("FCM rechazó la notificación", response.status);
        }
      }),
    );
  } catch (error) {
    console.error("No se pudo enviar la notificación push", error instanceof Error ? error.message : error);
  }
}
