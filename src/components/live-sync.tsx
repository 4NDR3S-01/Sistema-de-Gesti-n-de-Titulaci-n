"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Cada cuánto se pregunta si hubo cambios mientras la pestaña está a la vista. */
const POLL_MS = 15_000;
/** Sin mover el mouse ni teclear durante este tiempo se deja de preguntar (ahorra consultas). */
const IDLE_MS = 5 * 60_000;
/** Pausa antes de recargar: deja que el cambio termine de guardarse. */
const SETTLE_MS = 800;

function isTyping() {
  const element = document.activeElement;
  if (!element) return false;
  if (element instanceof HTMLElement && element.isContentEditable) return true;
  if (element.tagName === "TEXTAREA" || element.tagName === "SELECT") return true;
  // Casillas, radios y botones no cuentan: solo los campos donde se escribe.
  return element instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "file", "range"].includes(element.type);
}

/**
 * Mantiene la página al día sin recargar: consulta un número de versión muy liviano y,
 * si otra persona cambió algo, vuelve a pedir los datos al servidor (sin perder lo escrito).
 */
export function LiveSync() {
  const router = useRouter();

  useEffect(() => {
    let known: string | null = null;
    let pending = false;
    let lastActivity = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const refresh = () => {
      // Si la persona está escribiendo, se espera a que salga del campo.
      if (isTyping()) {
        pending = true;
        return;
      }
      pending = false;
      setTimeout(() => router.refresh(), SETTLE_MS);
    };

    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/v1/sync", { cache: "no-store", credentials: "same-origin" });
        if (!response.ok) return;
        const { version } = (await response.json()) as { version: string };
        if (known !== null && version !== known) refresh();
        known = version;
      } catch {
        /* sin conexión: se vuelve a intentar en la próxima vuelta */
      }
    };

    const schedule = () => {
      clearTimeout(timer);
      if (stopped) return;
      timer = setTimeout(async () => {
        if (Date.now() - lastActivity < IDLE_MS) await check();
        schedule();
      }, POLL_MS);
    };

    const wake = () => {
      const wasIdle = Date.now() - lastActivity >= IDLE_MS;
      lastActivity = Date.now();
      if (wasIdle) void check();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        lastActivity = Date.now();
        void check();
      }
    };
    const onFocusOut = () => {
      // Al salir de un campo se aplica la recarga que quedó en espera.
      setTimeout(() => {
        if (pending && !isTyping()) refresh();
      }, 0);
    };

    void check();
    schedule();
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("keydown", wake);
    // El contenido se desplaza dentro de un contenedor: se escucha en captura.
    document.addEventListener("scroll", wake, { capture: true, passive: true });
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      document.removeEventListener("scroll", wake, { capture: true });
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [router]);

  return null;
}
