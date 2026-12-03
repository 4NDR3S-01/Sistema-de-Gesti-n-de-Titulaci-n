import { describe, expect, it, vi } from "vitest";
import { PNG } from "pngjs";

vi.mock("server-only", () => ({}));
const { processSignature } = await import("@/lib/signature-processing");

/** Captura como la de la app: lienzo blanco 600×220 con borde gris, línea guía y un trazo. */
function appCapture({ border = true, baseline = true } = {}) {
  const w = 600, h = 220;
  const png = new PNG({ width: w, height: h });
  const set = (x: number, y: number, [r, g, b]: number[]) => {
    const i = (y * w + x) * 4;
    png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = 255;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, [255, 255, 255]);
  if (border) for (let k = 0; k < 2; k++) {
    for (let x = 0; x < w; x++) { set(x, k, [0xc5, 0xd0, 0xdb]); set(x, h - 1 - k, [0xc5, 0xd0, 0xdb]); }
    for (let y = 0; y < h; y++) { set(k, y, [0xc5, 0xd0, 0xdb]); set(w - 1 - k, y, [0xc5, 0xd0, 0xdb]); }
  }
  if (baseline) for (let x = 24; x < w - 24; x++) set(x, h - 40, [0xe3, 0xe9, 0xef]);
  // Trazo de la firma: una onda gruesa en el centro.
  for (let x = 220; x < 380; x++) {
    const y = Math.round(110 + 25 * Math.sin((x - 220) / 15));
    for (let d = -2; d <= 2; d++) for (let e = -2; e <= 2; e++) set(x + e, y + d, [17, 38, 74]);
  }
  return PNG.sync.write(png);
}

const size = (dataUrl: string) => PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));

describe("procesar la firma dibujada en la app", () => {
  it("recorta solo el trazo: el borde del recuadro y la línea guía no forman parte de la firma", () => {
    const out = processSignature(appCapture());
    expect(out).not.toBeNull();
    const { width, height } = size(out!);
    // El trazo mide ~165×60 px (+ margen); un recorte de todo el lienzo (600×220) sería el «cuadro».
    expect(width).toBeLessThan(220);
    expect(height).toBeLessThan(110);
  });
});
