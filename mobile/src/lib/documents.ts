import { File } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { downloadFile } from "@/lib/api";

/**
 * Muestra un PDF protegido sin guardarlo en Descargas: se baja a la caché de la app y se abre
 * en el visor del teléfono. Si no hay visor, abre el menú del sistema como respaldo.
 */
export async function openPdf(path: string, fileName: string, title: string) {
  const uri = await downloadFile(path, fileName);
  const file = new File(uri);
  if (await file.canPreview({ mimeType: "application/pdf" }).catch(() => false)) {
    await file.preview({ title, mimeType: "application/pdf" });
    return;
  }
  await sharePdf(uri, title);
}

/** Menú del sistema para guardar, imprimir o enviar (correo, WhatsApp, Drive…). */
export async function sharePdfFrom(path: string, fileName: string, title: string) {
  await sharePdf(await downloadFile(path, fileName), title);
}

async function sharePdf(uri: string, title: string) {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: title });
  }
}
