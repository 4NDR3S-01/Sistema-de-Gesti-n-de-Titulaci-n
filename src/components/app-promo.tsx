"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ChevronRight, Smartphone, X } from "lucide-react";

const KEY = "app-promo-dismissed";
const listeners = new Set<() => void>();

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Enlace discreto a la app bajo el formulario de inicio de sesión. */
export function AppLoginLink() {
  return (
    <Link className="app-login-link" href="/app">
      <span className="app-login-icon" aria-hidden="true">
        <Smartphone />
      </span>
      <span className="app-login-text">
        <strong>¿Prefieres el celular?</strong>
        <span>Descarga la app para Android</span>
      </span>
      <ChevronRight aria-hidden="true" className="app-login-chevron" />
    </Link>
  );
}

/** Tarjeta del panel del estudiante; al cerrarla no vuelve a salir en este navegador. */
export function AppPromoCard() {
  // En el servidor se asume cerrada para no mostrar y luego quitar la tarjeta.
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => true);
  if (dismissed) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // Sin almacenamiento la tarjeta vuelve a salir; no es grave.
    }
    listeners.forEach((listener) => listener());
  }

  return (
    <section className="app-promo" aria-labelledby="app-promo-title">
      <span className="app-login-icon" aria-hidden="true">
        <Smartphone />
      </span>
      <div className="app-promo-text">
        <h2 id="app-promo-title">Lleva tu titulación en el celular</h2>
        <p>Firma con el dedo, revisa tu defensa y recibe avisos al instante con la app para Android.</p>
      </div>
      <Link className="btn btn-primary" href="/app">
        Descargar la app
      </Link>
      <button type="button" className="icon-button" aria-label="No volver a mostrar" onClick={dismiss}>
        <X aria-hidden="true" />
      </button>
    </section>
  );
}
