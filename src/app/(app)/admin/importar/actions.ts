"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/current-user";
import { previewImport, saveImport, type ImportCounts, type ImportPreview } from "@/lib/data/imports";
import { MAX_FILE_BYTES, readWorkbook } from "@/lib/excel-import";
import { isImportGroup } from "@/lib/import-rules";
import { pgErrorCode } from "@/lib/db";

/** Lo que ve el navegador: sin los datos internos de cada fila. */
export type PreviewResult =
  { ok: true; preview: { [K in keyof ImportPreview]: Omit<ImportPreview[K][number], "data">[] } } | { ok: false; message: string };
export type SaveResult = { ok: true; counts: ImportCounts } | { ok: false; message: string };

async function load(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Elige el archivo de Excel." } as const;
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: "El archivo supera 5 MB. Divídelo en varios." } as const;
  if (!/\.xlsx$/i.test(file.name))
    return { ok: false, message: "Sube un archivo .xlsx (Excel). Si es .xls o .csv, guárdalo como .xlsx." } as const;
  const group = formData.get("group");
  if (!isImportGroup(group)) return { ok: false, message: "Elige qué vas a importar: docentes o estudiantes." } as const;
  const read = await readWorkbook(await file.arrayBuffer(), group);
  if (!read.ok) return read;
  return { ok: true, preview: await previewImport(read.sheets) } as const;
}

const strip = <T extends { data?: unknown }>(rows: T[]): Omit<T, "data">[] =>
  rows.map((row) => {
    const copy = { ...row };
    delete copy.data;
    return copy;
  });

/** Paso 1: lee el archivo y muestra cada fila (nueva, ya existe o con errores). No guarda nada. */
export async function previewImportAction(formData: FormData): Promise<PreviewResult> {
  await requireUser(["ADMIN"]);
  const result = await load(formData);
  if (!result.ok) return result;
  const { docentes, horarios, estudiantes } = result.preview;
  return { ok: true, preview: { docentes: strip(docentes), horarios: strip(horarios), estudiantes: strip(estudiantes) } };
}

/** Paso 2: vuelve a leer y validar el mismo archivo contra la base actual y guarda las filas nuevas. */
export async function saveImportAction(formData: FormData): Promise<SaveResult> {
  await requireUser(["ADMIN"]);
  const result = await load(formData);
  if (!result.ok) return result;
  try {
    const counts = await saveImport(result.preview);
    revalidatePath("/docentes");
    revalidatePath("/estudiantes");
    revalidatePath("/tribunales", "layout");
    return { ok: true, counts };
  } catch (error) {
    if (pgErrorCode(error) === "23505") {
      return { ok: false, message: "Mientras revisabas, alguien registró algunos de estos datos. Vuelve a revisar el archivo." };
    }
    console.error("Error al importar", error);
    return { ok: false, message: "No se pudo guardar. No se guardó nada; inténtalo de nuevo." };
  }
}
