import Constants from "expo-constants";
import { API_URL } from "@/lib/api";

/** Copia de src/lib/app-release.ts del servidor (la app no comparte código con la web). */
export function compareVersions(a: string, b: string): number {
  const parse = (value: string) => (/^\d+(\.\d+)*$/.test(value) ? value.split(".").map(Number) : null);
  const left = parse(a);
  const right = parse(b);
  if (!left || !right) return left ? 1 : right ? -1 : 0;
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export type UpdateStatus = "current" | "optional" | "required";

export const installedVersion = Constants.expoConfig?.version ?? "0.0.0";

export const downloadPage = `${API_URL}/app`;

/**
 * Consulta la última versión publicada. Sin conexión o si el servidor tarda,
 * no bloquea nada: se asume al día y se vuelve a revisar en el próximo arranque.
 */
export async function checkForUpdate(): Promise<{ status: UpdateStatus; latest: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${API_URL}/api/v1/app/latest`, { signal: controller.signal });
    if (!response.ok) return { status: "current", latest: installedVersion };
    const release = (await response.json()) as { version: string; minVersion: string };
    const status: UpdateStatus =
      compareVersions(installedVersion, release.minVersion) < 0
        ? "required"
        : compareVersions(installedVersion, release.version) < 0
          ? "optional"
          : "current";
    return { status, latest: release.version };
  } catch {
    return { status: "current", latest: installedVersion };
  } finally {
    clearTimeout(timer);
  }
}
