import "server-only";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";

const INK = [17, 38, 74]; // azul tinta
const MAX_INPUT_BYTES = 12 * 1024 * 1024;
const MAX_SIDE = 1400;

type Bitmap = { width: number; height: number; data: Uint8Array | Buffer };

function decode(content: Buffer): Bitmap | null {
  if (content.length > MAX_INPUT_BYTES) return null;
  const isPng = content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = content[0] === 0xff && content[1] === 0xd8;
  try {
    if (isPng) {
      const png = PNG.sync.read(content);
      return { width: png.width, height: png.height, data: png.data };
    }
    if (isJpeg) {
      // Límite de memoria: evita "bombas" de descompresión.
      const image = jpeg.decode(content, { useTArray: true, maxMemoryUsageInMB: 256, maxResolutionInMP: 60 });
      return { width: image.width, height: image.height, data: image.data };
    }
  } catch {
    return null;
  }
  return null;
}

/** Luminancia sobre fondo blanco (respeta la transparencia de firmas dibujadas). */
function luminance(src: Bitmap): { lum: Float32Array; width: number; height: number } {
  const scale = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const lum = new Float32Array(width * height);
  // Promedio por bloques al reducir: suaviza el ruido de la cámara.
  for (let y = 0; y < height; y++) {
    const sy0 = Math.floor(y / scale);
    const sy1 = Math.max(sy0 + 1, Math.min(src.height, Math.floor((y + 1) / scale)));
    for (let x = 0; x < width; x++) {
      const sx0 = Math.floor(x / scale);
      const sx1 = Math.max(sx0 + 1, Math.min(src.width, Math.floor((x + 1) / scale)));
      let sum = 0;
      let count = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * src.width + sx) * 4;
          const alpha = src.data[i + 3] / 255;
          const l = 0.299 * src.data[i] + 0.587 * src.data[i + 1] + 0.114 * src.data[i + 2];
          sum += l * alpha + 255 * (1 - alpha);
          count++;
        }
      }
      lum[y * width + x] = sum / count;
    }
  }
  return { lum, width, height };
}


/** ¿Tiene píxeles transparentes? (firma dibujada, no foto). */
function hasTransparency(bitmap: Bitmap): boolean {
  let transparent = 0;
  for (let i = 3; i < bitmap.data.length; i += 4) if (bitmap.data[i] < 250) transparent++;
  return transparent > bitmap.width * bitmap.height * 0.05;
}

/** Umbral de Otsu: separa los tonos claros (papel) de los oscuros (mesa, tinta, sombras). */
function otsu(lum: Float32Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const value of lum) hist[Math.max(0, Math.min(255, Math.round(value)))]++;
  const total = lum.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, weightB = 0, best = 0, threshold = 127;
  for (let t = 0; t < 256; t++) {
    weightB += hist[t];
    if (!weightB) continue;
    const weightF = total - weightB;
    if (!weightF) break;
    sumB += t * hist[t];
    const between = weightB * weightF * (sumB / weightB - (sum - sumB) / weightF) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

/**
 * Zona útil de la hoja: la región clara más grande (el papel), con sus agujeros rellenos (la
 * firma queda dentro) y recortada un margen hacia adentro. Así los bordes de la hoja, la mesa y
 * su sombra —o el marco de un lienzo dibujado— no se confunden con tinta.
 */
function paperInterior(lum: Float32Array, width: number, height: number): Uint8Array {
  const total = width * height;
  const bright = new Uint8Array(total);
  const threshold = otsu(lum);
  for (let i = 0; i < total; i++) bright[i] = lum[i] > threshold ? 1 : 0;

  // Componente clara más grande (4 vecinos).
  const label = new Int32Array(total).fill(-1);
  const stack = new Int32Array(total);
  let bestLabel = -1, bestSize = 0, next = 0;
  for (let start = 0; start < total; start++) {
    if (!bright[start] || label[start] !== -1) continue;
    let top = 0, count = 0;
    stack[top++] = start;
    label[start] = next;
    while (top) {
      const i = stack[--top];
      count++;
      const x = i % width;
      for (const j of [i - width, i + width, x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1]) {
        if (j >= 0 && j < total && bright[j] && label[j] === -1) {
          label[j] = next;
          stack[top++] = j;
        }
      }
    }
    if (count > bestSize) {
      bestSize = count;
      bestLabel = next;
    }
    next++;
  }
  const inside = new Uint8Array(total).fill(1);
  // Sin una hoja clara reconocible, no se restringe nada.
  if (bestSize < total * 0.2) return inside;

  // Relleno: lo que no es papel y se alcanza desde el borde de la imagen queda fuera.
  const outside = new Uint8Array(total);
  let top = 0;
  const push = (i: number) => {
    if (label[i] !== bestLabel && !outside[i]) {
      outside[i] = 1;
      stack[top++] = i;
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (top) {
    const i = stack[--top];
    const x = i % width;
    if (i - width >= 0) push(i - width);
    if (i + width < total) push(i + width);
    if (x > 0) push(i - 1);
    if (x < width - 1) push(i + 1);
  }

  // Margen hacia adentro: fuera todo píxel con algo de «afuera» (o el borde) a menos de r.
  const r = Math.max(4, Math.round(Math.min(width, height) * 0.025));
  const stride = width + 1;
  const integral = new Int32Array(stride * (height + 1));
  for (let y = 1; y <= height; y++) {
    let row = 0;
    for (let x = 1; x <= width; x++) {
      row += outside[(y - 1) * width + (x - 1)];
      integral[y * stride + x] = integral[(y - 1) * stride + x] + row;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < r || y < r || x >= width - r || y >= height - r) {
        inside[y * width + x] = 0;
        continue;
      }
      const x0 = x - r, x1 = x + r + 1, y0 = y - r, y1 = y + r + 1;
      const near = integral[y1 * stride + x1] - integral[y0 * stride + x1] - integral[y1 * stride + x0] + integral[y0 * stride + x0];
      inside[y * width + x] = near === 0 ? 1 : 0;
    }
  }
  return inside;
}

/**
 * "Escanea" una firma: compara cada píxel con el promedio de su vecindario
 * (umbral adaptativo) para ignorar sombras y luz desigual, deja el trazo en
 * tinta azul sobre fondo transparente y lo recorta. Devuelve un PNG en data URL
 * o null si no encuentra una firma.
 */
export function processSignature(content: Buffer): string | null {
  const bitmap = decode(content);
  if (!bitmap) return null;
  const { lum, width, height } = luminance(bitmap);

  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 1; y <= height; y++) {
    let row = 0;
    for (let x = 1; x <= width; x++) {
      row += lum[(y - 1) * width + (x - 1)];
      integral[y * stride + x] = integral[(y - 1) * stride + x] + row;
    }
  }

  // Una firma dibujada llega con fondo transparente: no hay hoja ni mesa que descartar, y
  // recortar un margen borraría los trazos hechos cerca del borde. Las fotos nunca son transparentes.
  const drawn = hasTransparency(bitmap);
  const inside = drawn ? new Uint8Array(width * height).fill(1) : paperInterior(lum, width, height);
  const radius = Math.max(12, Math.round(Math.max(width, height) / 28));
  const alpha = new Uint8Array(width * height);
  let minX = width, minY = height, maxX = -1, maxY = -1, inked = 0;
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      if (!inside[y * width + x]) continue;
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const sum = integral[y1 * stride + x1] - integral[y0 * stride + x1] - integral[y1 * stride + x0] + integral[y0 * stride + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const l = lum[y * width + x];
      const darkness = mean * 0.82 - l;
      if (darkness > 0 && mean - l >= 22) {
        const a = Math.min(255, 70 + darkness * 6);
        alpha[y * width + x] = a;
        if (a > 40) {
          inked++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  const ratio = inked / (width * height);
  if (maxX < 0 || ratio < 0.0015 || ratio > 0.45) return null;

  const pad = 12;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const outScale = Math.min(1, 600 / cropW);
  const outW = Math.max(1, Math.round(cropW * outScale));
  const outH = Math.max(1, Math.round(cropH * outScale));

  const out = new PNG({ width: outW, height: outH });
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const sx = minX + Math.min(cropW - 1, Math.floor(x / outScale));
      const sy = minY + Math.min(cropH - 1, Math.floor(y / outScale));
      const o = (y * outW + x) * 4;
      out.data[o] = INK[0];
      out.data[o + 1] = INK[1];
      out.data[o + 2] = INK[2];
      out.data[o + 3] = alpha[sy * width + sx];
    }
  }
  return `data:image/png;base64,${PNG.sync.write(out).toString("base64")}`;
}
