import { useEffect } from "react";
import { AppState } from "react-native";
import * as Notifications from "expo-notifications";
import { api } from "@/lib/api";

/** Cada cuánto se pregunta al servidor si hubo cambios, con la app abierta. */
const POLL_MS = 15_000;
/** Pausa antes de recargar: deja que el cambio termine de guardarse. */
const SETTLE_MS = 800;

type Listener = () => void;
const listeners = new Set<Listener>();

/** Las pantallas se suscriben aquí y recargan sus datos cuando alguien cambió algo. */
export function onDataChanged(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  setTimeout(() => listeners.forEach((listener) => listener()), SETTLE_MS);
}

/**
 * Mantiene la app al día sin deslizar para recargar: consulta un número de versión muy
 * liviano mientras la app está en primer plano, y además recarga al llegar una notificación.
 */
export function useLiveSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let known: string | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    const check = async () => {
      try {
        const { version } = await api.get<{ version: string }>("/api/v1/sync");
        if (known !== null && version !== known) emit();
        known = version;
      } catch {
        /* sin conexión: se intenta en la próxima vuelta */
      }
    };
    const start = () => {
      clearInterval(timer);
      void check();
      timer = setInterval(check, POLL_MS);
    };
    const stop = () => clearInterval(timer);

    if (AppState.currentState === "active") start();
    const appState = AppState.addEventListener("change", (state) => (state === "active" ? start() : stop()));
    // Un aviso que llega con la app abierta trae un cambio: se recarga al instante.
    const received = Notifications.addNotificationReceivedListener(() => {
      emit();
      void check();
    });
    return () => {
      stop();
      appState.remove();
      received.remove();
    };
  }, [enabled]);
}
