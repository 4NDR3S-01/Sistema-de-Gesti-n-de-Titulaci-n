import type { Href } from "expo-router";

/**
 * Pantalla de la app que corresponde al enlace web de una notificación
 * (el servidor arma los avisos con rutas de la web).
 */
export function appRouteFor(href: string, isStudent: boolean): Href | null {
  const path = href.split("?")[0];
  if (path.startsWith("/registro-pat-2")) return "/(student)/registro";
  if (path.startsWith("/mi-defensa")) return "/(student)/defensa";
  if (path.startsWith("/perfil")) return "/cuenta/perfil";
  if (path.startsWith("/aprobacion-pat-2")) return "/(staff)/bandeja";
  if (path.startsWith("/tribunales")) return "/(staff)/tribunales";
  if (path === "/panel" || path === "/") return isStudent ? "/(student)" : "/(staff)";
  return null;
}
