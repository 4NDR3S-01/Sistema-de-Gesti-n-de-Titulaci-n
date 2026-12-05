"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

export type ToastTone = "success" | "error" | "info";
type Toast = { id: number; tone: ToastTone; title: string; detail?: string };

const EVENT = "app:toast";

/** Muestra un aviso breve que se cierra solo. Se puede llamar desde cualquier componente cliente. */
export function toast(title: string, options: { tone?: ToastTone; detail?: string } = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Omit<Toast, "id">>(EVENT, { detail: { title, tone: options.tone ?? "success", detail: options.detail } }));
}

const icons = { success: CircleCheck, error: CircleAlert, info: Info };

/** Pila de avisos de la aplicación (una por página, en el layout). */
export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  const next = useRef(0);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<Omit<Toast, "id">>).detail;
      const id = ++next.current;
      setItems((current) => [...current.slice(-2), { ...detail, id }]);
      // Los errores se quedan un poco más para que se alcancen a leer.
      window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), detail.tone === "error" ? 7000 : 4500);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div className="toaster" aria-live="polite" aria-relevant="additions">
      {items.map((item) => {
        const Icon = icons[item.tone];
        return (
          <div key={item.id} className={`toast toast-${item.tone}`} role={item.tone === "error" ? "alert" : "status"}>
            <Icon aria-hidden="true" className="toast-icon" />
            <div className="toast-text">
              <strong>{item.title}</strong>
              {item.detail ? <span>{item.detail}</span> : null}
            </div>
            <button type="button" className="toast-close" onClick={() => setItems((current) => current.filter((x) => x.id !== item.id))}>
              <X aria-hidden="true" />
              <span className="sr-only">Cerrar aviso</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Convierte el mensaje que trae la página (?ok= / ?error=) en un aviso y limpia la URL,
 * para que no se repita al recargar ni quede en el historial.
 */
export function FlashToast({ message, tone = "success" }: { message?: string; tone?: ToastTone }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (!message || shown.current === message) return;
    shown.current = message;
    toast(message, { tone });
    const rest = new URLSearchParams(params.toString());
    rest.delete("ok");
    rest.delete("error");
    rest.delete("detalle");
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [message, tone, params, pathname, router]);

  return null;
}
