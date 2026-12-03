/**
 * Versión publicada de la app Android. Se actualiza en cada versión:
 * compilar el APK, copiarlo a public/downloads/ y anotar aquí sus datos.
 */
export type AppRelease = {
  version: string;
  /** Versiones anteriores a esta ya no funcionan con el servidor y deben actualizarse. */
  minVersion: string;
  sizeMb: number;
  sha256: string;
  downloadUrl: string;
  publishedAt: string;
};

export const appRelease: AppRelease = {
  version: "1.10.1",
  // 1.1.0 ocultaba campos de la Unidad de Titulación que el servidor ahora exige.
  minVersion: "1.2.0",
  sizeMb: 35,
  sha256: "9910040b155630307f72e574643c0d43d31924fe3c0ff83fd46917fd69a6cc28",
  downloadUrl: "/downloads/titulacion-uleam-1.10.1.apk",
  publishedAt: "2026-12-03",
};

/** -1, 0 o 1 comparando "1.10.0" con "1.9.0" por partes numéricas. */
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

export function updateStatus(installed: string, release: Pick<AppRelease, "version" | "minVersion">): UpdateStatus {
  if (compareVersions(installed, release.minVersion) < 0) return "required";
  if (compareVersions(installed, release.version) < 0) return "optional";
  return "current";
}
