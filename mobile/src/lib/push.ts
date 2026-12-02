import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { api } from "@/lib/api";

/**
 * Notificaciones push (Firebase Cloud Messaging): el teléfono se registra en el servidor al
 * iniciar sesión y se da de baja al cerrarla. Si el permiso se niega o Firebase no está
 * configurado en esta compilación, la app funciona igual: los avisos siguen en Cuenta y por correo.
 */

// Con la app abierta, la notificación también se muestra arriba.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let registered: string | null = null;

export async function registerForPush(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync("avisos", {
      name: "Avisos del trámite",
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#00578A",
    });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return;
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== "string" || data === registered) return;
    await api.post("/api/v1/me/push", { token: data, platform: "android" });
    registered = data;
  } catch {
    // Sin Firebase en esta compilación o sin conexión: se intentará en el próximo inicio.
  }
}

export async function unregisterForPush(): Promise<void> {
  const token = registered;
  // Se olvida primero: si la sesión ya expiró, el 401 vuelve a cerrar sesión y no debe repetirse.
  registered = null;
  if (!token) return;
  try {
    await api.del(`/api/v1/me/push?token=${encodeURIComponent(token)}`);
  } catch {
    // Si falla, el servidor lo olvidará cuando Firebase diga que el token ya no sirve.
  }
}

/** Al tocar una notificación (con la app abierta, en segundo plano o cerrada), abre su pantalla. */
export function usePushNavigation(open: (href: string) => void) {
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    const href = response.notification.request.content.data?.href;
    if (handled.current === id || typeof href !== "string") return;
    handled.current = id;
    open(href);
  }, [response, open]);
}
