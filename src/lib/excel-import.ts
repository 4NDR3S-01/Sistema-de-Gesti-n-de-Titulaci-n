import "server-only";
import ExcelJS from "exceljs";
import { DAY_NAMES, GROUP_SHEETS, SHEETS, cellText, type ImportGroup, type SheetKind } from "@/lib/import-rules";
import { CLASS_FIRST, CLASS_LAST, HALF_HOURS } from "@/lib/class-rules";
import { academicPeriods, patParallels } from "@/lib/pat-options";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 2000;

const ULEAM = "FF00578A";
const HINT = "FF5B6B7A";

/** Plantilla propia: instrucciones, una hoja por tipo con encabezados, ejemplos y listas desplegables. */
export async function buildTemplate(careers: string[], group: ImportGroup): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  book.creator = "Sistema de Gestión de Titulación ULEAM";
  book.created = new Date();

  const help = book.addWorksheet("Instrucciones", { properties: { tabColor: { argb: ULEAM } } });
  help.getColumn(1).width = 110;
  const steps =
    group === "docentes"
      ? [
          "Llena la hoja Docentes y, si quieres, la hoja Horarios con sus clases. Puedes dejar una de las dos vacía.",
          "No cambies los encabezados (fila 1). Los campos con * son obligatorios. Borra la fila de ejemplo.",
          "Docentes: el nombre va con su grado (Ing., Lic., PhD.) y el título académico completo. El correo es opcional.",
          `Horarios: de lunes a viernes, entre ${CLASS_FIRST} y ${CLASS_LAST}, en medias horas (07:00, 07:30…). El docente debe estar en el sistema o en la hoja Docentes, escrito igual.`,
        ]
      : [
          "Llena la hoja Estudiantes, un estudiante por fila.",
          "No cambies los encabezados (fila 1). Los campos con * son obligatorios. Borra la fila de ejemplo.",
          "Cédula ecuatoriana válida, correo @live.uleam.edu.ec y una carrera de la lista desplegable.",
          "Los estudiantes importados crean su contraseña con «¿Olvidaste tu contraseña?» usando su correo institucional.",
        ];
  const lines: [string, boolean?][] = [
    [`Plantilla de ${group === "docentes" ? "docentes y horarios" : "estudiantes"} — Sistema de Gestión de Titulación ULEAM`, true],
    [""],
    ...[
      ...steps,
      `Sube el archivo en Administración → Importar desde Excel → ${group === "docentes" ? "Docentes" : "Estudiantes"}. Verás cada fila antes de guardar: nada se guarda sin tu confirmación.`,
      "Las filas que ya existen se omiten; las que tienen errores se marcan para que las corrijas y vuelvas a subir el archivo.",
    ].map((text, index): [string] => [`${index + 1}. ${text}`]),
  ];
  lines.forEach(([text, bold], index) => {
    const cell = help.getCell(index + 1, 1);
    cell.value = text;
    cell.font = bold ? { bold: true, size: 14, color: { argb: ULEAM } } : { size: 11 };
    cell.alignment = { wrapText: true, vertical: "top" };
  });

  // Hoja oculta con las listas de las desplegables.
  const lists = book.addWorksheet("Listas", { state: "veryHidden" });
  const columns: Record<string, string[]> = {
    carreras: careers.length ? careers : ["(crea carreras primero)"],
    dias: DAY_NAMES,
    horas: HALF_HOURS,
    paralelos: [...patParallels],
    periodos: academicPeriods(),
  };
  Object.values(columns).forEach((values, column) => values.forEach((value, row) => (lists.getCell(row + 1, column + 1).value = value)));
  const range = (name: keyof typeof columns) => {
    const column = String.fromCharCode(65 + Object.keys(columns).indexOf(name));
    return `Listas!$${column}$1:$${column}$${columns[name].length}`;
  };

  for (const kind of GROUP_SHEETS[group]) {
    const spec = SHEETS[kind];
    const sheet = book.addWorksheet(spec.title, { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = spec.columns.map((column) => ({ header: column.header, width: column.width }));
    const header = sheet.getRow(1);
    header.height = 22;
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ULEAM } };
      cell.alignment = { vertical: "middle" };
    });
    const example = sheet.addRow(spec.columns.map((column) => column.example));
    example.font = { italic: true, color: { argb: HINT } };
    // Cédula, celular y horas como texto: así Excel no borra el 0 inicial ni las cambia a decimales.
    spec.columns.forEach((column, index) => {
      if (/Cédula|Celular|Desde|Hasta/.test(column.header)) sheet.getColumn(index + 1).numFmt = "@";
    });

    const list = (column: number, name: keyof typeof columns, prompt: string) => {
      for (let row = 2; row <= 500; row++) {
        sheet.getCell(row, column).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [range(name)],
          showErrorMessage: true,
          errorTitle: "Valor no válido",
          error: prompt,
        };
      }
    };
    if (kind === "horarios") {
      list(2, "dias", "Elige un día de lunes a viernes.");
      list(3, "horas", `Elige una hora entre ${CLASS_FIRST} y ${CLASS_LAST}.`);
      list(4, "horas", `Elige una hora entre ${CLASS_FIRST} y ${CLASS_LAST}.`);
    }
    if (kind === "estudiantes") {
      list(5, "carreras", "Elige una carrera de la lista.");
      list(7, "paralelos", "Elige un paralelo de la lista.");
      list(8, "periodos", "Elige un periodo de la lista (AAAA-1 o AAAA-2).");
    }
  }
  book.views = [{ x: 0, y: 0, width: 10000, height: 20000, firstSheet: 0, activeTab: 0, visibility: "visible" }];
  return Buffer.from(await book.xlsx.writeBuffer());
}

export type ReadResult = { ok: true; sheets: Record<SheetKind, string[][]> } | { ok: false; message: string };

/** Lee las hojas conocidas (por su nombre) y devuelve sus filas como texto, sin el encabezado. */
export async function readWorkbook(buffer: ArrayBuffer, group: ImportGroup): Promise<ReadResult> {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(buffer);
  } catch {
    return { ok: false, message: "No se pudo leer el archivo. Súbelo en formato Excel (.xlsx), por ejemplo la plantilla descargada." };
  }
  const sheets = { docentes: [], horarios: [], estudiantes: [] } as Record<SheetKind, string[][]>;
  let found = 0;
  for (const kind of GROUP_SHEETS[group]) {
    const spec = SHEETS[kind];
    const sheet = book.worksheets.find((item) => item.name.trim().toLowerCase() === spec.title.toLowerCase());
    if (!sheet) continue;
    found++;
    const headers = spec.columns.map((_, index) =>
      cellText(sheet.getCell(1, index + 1).value)
        .replace(/\s*\*$/, "")
        .toLowerCase(),
    );
    const expected = spec.columns.map((column) => column.header.replace(/\s*\*$/, "").toLowerCase());
    if (headers.join("|") !== expected.join("|")) {
      return {
        ok: false,
        message: `La hoja «${spec.title}» no tiene los encabezados de la plantilla. Descarga la plantilla y copia tus datos en ella.`,
      };
    }
    const rows: string[][] = [];
    for (let row = 2; row <= sheet.rowCount; row++) {
      rows.push(spec.columns.map((_, index) => cellText(sheet.getCell(row, index + 1).value)));
    }
    // Se ignora la fila de ejemplo si quedó tal cual.
    const example = spec.columns.map((column) => column.example);
    if (rows[0] && rows[0].join("|") === example.join("|")) rows[0] = rows[0].map(() => "");
    while (rows.length && rows.at(-1)!.every((cell) => !cell)) rows.pop();
    if (rows.length > MAX_ROWS)
      return { ok: false, message: `La hoja «${spec.title}» tiene más de ${MAX_ROWS} filas. Divídela en varios archivos.` };
    sheets[kind] = rows;
  }
  if (!found) {
    const other = group === "docentes" ? "estudiantes" : "docentes";
    const isOther = book.worksheets.some((item) => item.name.trim().toLowerCase() === SHEETS[other].title.toLowerCase());
    return {
      ok: false,
      message: isOther
        ? `Este archivo es la plantilla de ${other}. Súbelo en la pestaña «${SHEETS[other].title}».`
        : `El archivo no tiene ${group === "docentes" ? "las hojas Docentes ni Horarios" : "la hoja Estudiantes"}. Usa la plantilla de esta pestaña.`,
    };
  }
  return { ok: true, sheets };
}
