"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Eraser, LoaderCircle, PenLine, Upload } from "lucide-react";
import { saveSignatureAction } from "@/app/(app)/registro-pat-2/actions";

const INK = [17, 38, 74]; // azul tinta

/** Recorta un lienzo al área con trazos y lo devuelve como PNG transparente. */
function cropToInk(source: HTMLCanvasElement, maxWidth = 600): string | null {
  const ctx = source.getContext("2d");
  if (!ctx) return null;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1, inked = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 40) {
        inked++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const ratio = inked / (width * height);
  if (maxX < 0 || ratio < 0.0015) return null;

  const pad = 12;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const scale = Math.min(1, maxWidth / w);
  const out = document.createElement("canvas");
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  out.getContext("2d")?.drawImage(source, minX, minY, w, h, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

/**
 * "Escanea" la foto de una firma hecha en papel con el mismo proceso que la app (en el
 * servidor): reconoce la hoja, descarta sus bordes, la mesa y las sombras, deja el trazo en azul
 * tinta sobre fondo transparente y lo recorta. Antes se reduce la foto en el navegador (cualquier
 * formato que el navegador abra, enviado como JPEG liviano).
 */
async function processPhoto(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) return null;
  const body = new FormData();
  body.append("image", blob, "firma.jpg");
  const response = await fetch("/api/v1/pat/signature/process", { method: "POST", body });
  if (response.status === 422) return null;
  if (!response.ok) throw new Error("process");
  const data = (await response.json()) as { image?: string };
  return data.image ?? null;
}

export function SignaturePad({ signerName }: { signerName: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"draw" | "photo">("draw");
  const [preview, setPreview] = useState<string | null>(null);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    if (mode !== "draw") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = `rgb(${INK.join(",")})`;
  }, [mode]);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const ctx = event.currentTarget.getContext("2d");
    const { x, y } = point(event);
    ctx?.beginPath();
    ctx?.moveTo(x, y);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = event.currentTarget.getContext("2d");
    const { x, y } = point(event);
    ctx?.lineTo(x, y);
    ctx?.stroke();
    if (!hasStrokes) setHasStrokes(true);
  }

  function clear() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
    setPreview(null);
    setError("");
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Selecciona una foto (JPG o PNG).");
      return;
    }
    setBusy(true);
    try {
      const result = await processPhoto(file);
      if (!result) setError("No se detectó una firma. Usa una hoja blanca, buena luz y tinta oscura.");
      setPreview(result);
    } catch {
      setError("No se pudo leer la imagen. Prueba con otra foto.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setError("");
    const image =
      mode === "draw" ? (canvasRef.current ? cropToInk(canvasRef.current) : null) : preview;
    if (!image) {
      setError(mode === "draw" ? "Dibuja tu firma antes de guardarla." : "Sube la foto de tu firma.");
      return;
    }
    setBusy(true);
    const result = await saveSignatureAction(image, mode === "draw" ? "DRAW" : "PHOTO");
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="signature-pad">
      <div className="segmented" role="tablist" aria-label="Forma de firmar">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "draw"}
          onClick={() => {
            setMode("draw");
            clear();
          }}
        >
          <PenLine aria-hidden="true" /> Dibujar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "photo"}
          onClick={() => {
            setMode("photo");
            clear();
          }}
        >
          <Camera aria-hidden="true" /> Foto de mi firma
        </button>
      </div>

      {mode === "draw" ? (
        <div className="signature-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="signature-canvas"
            aria-label={`Área para la firma de ${signerName}`}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={() => (drawing.current = false)}
            onPointerLeave={() => (drawing.current = false)}
          />
          <span className="signature-baseline" aria-hidden="true">
            {signerName}
          </span>
        </div>
      ) : (
        <div className="signature-photo">
          {preview ? (
            <div className="signature-sheet">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
              <img src={preview} alt="Firma procesada" />
              <span className="signature-sheet-line">{signerName}</span>
              <small className="signature-sheet-hint">Así quedará en tu formato</small>
            </div>
          ) : (
            <label className="dropzone">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(event) => onPhoto(event.target.files?.[0])}
              />
              {busy ? <LoaderCircle className="spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
              <strong>{busy ? "Procesando la foto…" : "Toma o sube una foto de tu firma"}</strong>
              <small>Firma con tinta oscura sobre una hoja blanca. Recortamos y quitamos el fondo.</small>
            </label>
          )}
        </div>
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="signature-actions">
        <button className="btn btn-ghost btn-sm" type="button" onClick={clear} disabled={busy}>
          <Eraser aria-hidden="true" /> {mode === "draw" ? "Limpiar" : "Otra foto"}
        </button>
        <button
          className="btn btn-primary btn-sm"
          type="button"
          onClick={save}
          disabled={busy || (mode === "draw" ? !hasStrokes : !preview)}
        >
          {busy ? <LoaderCircle className="spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Guardar mi firma
        </button>
      </div>
    </div>
  );
}
