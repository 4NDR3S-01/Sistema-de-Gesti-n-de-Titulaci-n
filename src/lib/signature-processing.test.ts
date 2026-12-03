import { describe, expect, it, vi } from "vitest";
import jpeg from "jpeg-js";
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

/** Foto de celular: mesa gris, hoja blanca algo girada con su sombra, luz desigual y la firma. */
function phonePhoto() {
  const w = 1600, h = 1200, data = Buffer.alloc(w * h * 4);
  const inPaper = (x: number, y: number) => {
    const a = 0.04;
    const xr = (x - 800) * Math.cos(a) + (y - 600) * Math.sin(a);
    const yr = -(x - 800) * Math.sin(a) + (y - 600) * Math.cos(a);
    return Math.abs(xr) < 620 && Math.abs(yr) < 420;
  };
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 10;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let l = inPaper(x, y) ? 235 - (x / w) * 45 - (y / h) * 25 : 120;
      if (!inPaper(x, y) && inPaper(x - 18, y - 14)) l = 80; // sombra de la hoja sobre la mesa
      if (inPaper(x, y) && x > 1100 && y > 700) l -= 30; // sombra de la mano
      const stroke = Math.abs(y - (620 + 60 * Math.sin((x - 450) / 55))) < 5 && x > 450 && x < 1150;
      const loop = Math.abs(Math.hypot(x - 700, y - 560) - 70) < 4;
      if (stroke || loop) l = 40;
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, l + noise()));
      data[i + 3] = 255;
    }
  return Buffer.from(jpeg.encode({ data, width: w, height: h }, 85).data);
}

describe("procesar la foto de una firma en papel", () => {
  it("quita los bordes y la sombra de la hoja: queda solo el trazo, sin «cuadro»", () => {
    const out = processSignature(phonePhoto());
    expect(out).not.toBeNull();
    const png = size(out!);
    // El trazo ocupa ~700×200 px de la foto (1600 px de ancho, reducida a 1400); con el borde
    // de la hoja el recorte sería casi toda la foto (proporción ~1,4).
    expect(png.width / png.height).toBeGreaterThan(2.4);
    // Los bordes de la salida quedan transparentes: no hay líneas del contorno de la hoja.
    const alphaAt = (x: number, y: number) => png.data[(y * png.width + x) * 4 + 3];
    let edgeInk = 0;
    for (let x = 0; x < png.width; x++) edgeInk += alphaAt(x, 0) > 40 ? 1 : 0;
    for (let x = 0; x < png.width; x++) edgeInk += alphaAt(x, png.height - 1) > 40 ? 1 : 0;
    expect(edgeInk).toBe(0);
  });

  it("captura de la app con borde grueso (pantalla de alta densidad): el borde no es firma", () => {
    const w = 1800, h = 660;
    const png = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const border = x < 4 || y < 4 || x >= w - 4 || y >= h - 4;
        const stroke = Math.abs(y - Math.round(330 + 60 * Math.sin((x - 600) / 40))) < 7 && x > 600 && x < 1200;
        const v = stroke ? 40 : border ? 0xc5 : 255;
        png.data[i] = png.data[i + 1] = png.data[i + 2] = v;
        png.data[i + 3] = 255;
      }
    const out = processSignature(PNG.sync.write(png));
    expect(out).not.toBeNull();
    const result = size(out!);
    expect(result.width / result.height).toBeGreaterThan(2.4);
  });
});

describe("firma dibujada (fondo transparente)", () => {
  it("no recorta los trazos que llegan casi al borde del recuadro", () => {
    const w = 1200, h = 400;
    const png = new PNG({ width: w, height: h });
    const ink = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      png.data[i] = 6; png.data[i + 1] = 49; png.data[i + 2] = 79; png.data[i + 3] = 255;
    };
    // Línea horizontal y una raya vertical pegada al borde izquierdo (x = 2..7).
    for (let x = 2; x < w - 200; x++) for (let d = -3; d <= 3; d++) ink(x, 200 + d);
    for (let y = 60; y < 340; y++) for (let x = 2; x < 8; x++) ink(x, y);
    const out = processSignature(PNG.sync.write(png));
    expect(out).not.toBeNull();
    const result = size(out!);
    // La raya del borde mide 280 px de alto: si se conserva, la salida es alta (≈ 1/3 del ancho);
    // si el margen la borra, solo queda la línea horizontal (salida muy baja).
    expect(result.height / result.width).toBeGreaterThan(0.25);
  });
});
