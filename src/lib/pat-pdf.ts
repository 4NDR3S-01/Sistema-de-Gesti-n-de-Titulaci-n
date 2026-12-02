import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { jsPDF } from "jspdf";
import type { PatDocumentData, PatDocumentMember } from "@/lib/pat-document-types";
import { ageFrom, COMPLEXIVO_OPTION, isComplexivo, patArticulations, patResearchLines, TIC_OPTION } from "@/lib/pat-options";

const NOT_APPLICABLE = "No aplica";

/* Geometría del formato oficial PAT-04-F-002.
 * El original está en Letter; el sistema genera A4 y centra el contenido
 * (175 mm de ancho útil) conservando las medidas verticales del formato. */
const PAGE_W = 210;
const MARGIN = 17.5;
const CONTENT_W = 175;
const HEADER_X = 22.5;
const HEADER_Y = 5;
const HEADER_H = 23;
const HEADER_LOGO_W = 24.5;
const HEADER_DOC_W = 100.5;
const HEADER_CODE_W = 40;
const DATA_Y = 34;
const ROW_H = 7.2;
const BOTTOM = 286;
const FOOTER_Y = 290;

const DATA_PAD = 1.8;
const DIS_PAD = 3.5;
const BAND_H = 8;
const LINE = 3.2; // separación entre líneas de valores partidos

let logoCache: string | null = null;
function logo(): string {
  logoCache ??= `data:image/png;base64,${readFileSync(
    join(process.cwd(), "public/brand/uleam-logo-vertical.png"),
  ).toString("base64")}`;
  return logoCache;
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** Fecha ISO AAAA-MM-DD como en el formato: «10 de agosto del 2003». */
function formatDate(value?: string | null): string {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} de ${month} del ${match[1]}` : value;
}

/** «Soltero/a» → «Soltera» o «Soltero» según el sexo. */
function genderedStatus(status: string | undefined, sex: string): string {
  if (!status) return "";
  if (!status.includes("o/a")) return status;
  if (sex === "Femenino") return status.replace("o/a", "a");
  if (sex === "Masculino") return status.replace("o/a", "o");
  return status;
}

/** El nivel se imprime sin la palabra «nivel» (registros antiguos la traían). */
const levelText = (level?: string) => (level ?? "").replace(/ nivel$/i, "");

/** Etiqueta y valor que comparten una misma celda (etiqueta en negrita). */
type DataCell = {
  label: string;
  value: string;
  w: number;
  minHeight?: number;
};

type PreparedCell = DataCell & {
  labelWidth: number;
  valueLines: string[];
  /** El valor no cabe junto a la etiqueta y va en la línea siguiente. */
  below: boolean;
  rowHeight: number;
};

const DATA_SIZE = 10;
const DATA_LINE = 4.3;

type ApprovalCell = {
  text: string;
  w: number;
  bold?: boolean;
  size?: number;
  align?: "left" | "center";
  valign?: "top" | "middle";
};

class PatPdf {
  doc = new jsPDF({ unit: "mm", format: "a4" });
  y = DATA_Y;
  private pageLabels: string[] = [];
  /** El examen complexivo no lleva modalidad, tema, propuesta, línea, articulación ni tutor. */
  private complexivo: boolean;

  constructor(private data: PatDocumentData) {
    this.complexivo = isComplexivo(data.approvalOption);
    this.doc.setFont("helvetica", "normal");
    this.doc.setLineWidth(0.2);
    this.doc.setDrawColor(0, 0, 0);
    this.doc.setTextColor(0, 0, 0);
  }

  private font(style: "normal" | "bold" | "italic" | "bolditalic", size: number) {
    this.doc.setFont("helvetica", style);
    this.doc.setFontSize(size);
  }

  private measure(text: string, style: "normal" | "bold" | "italic" | "bolditalic", size: number) {
    this.font(style, size);
    return this.doc.getTextWidth(text);
  }

  private wrap(text: string, width: number, style: "normal" | "bold" | "italic" | "bolditalic", size: number) {
    if (!text) return [] as string[];
    this.font(style, size);
    return this.doc.splitTextToSize(text, Math.max(1, width)) as string[];
  }

  private dashedLine(x1: number, y: number, x2: number) {
    const { doc } = this;
    for (let x = x1; x < x2; x += 2) {
      doc.line(x, y, Math.min(x + 1.1, x2), y);
    }
  }

  private textLines(lines: string[], x: number, y: number, lineHeight: number) {
    lines.forEach((line, index) => this.doc.text(line, x, y + index * lineHeight));
  }

  /* ------------------------------------------------------------- Cabecera */

  header() {
    const { doc } = this;
    const x = HEADER_X;
    const y = HEADER_Y;
    const middleX = x + HEADER_LOGO_W;
    const codeX = middleX + HEADER_DOC_W;
    const right = x + HEADER_LOGO_W + HEADER_DOC_W + HEADER_CODE_W;

    doc.rect(x, y, HEADER_LOGO_W + HEADER_DOC_W + HEADER_CODE_W, HEADER_H);
    doc.line(middleX, y, middleX, y + HEADER_H);
    doc.line(codeX, y, codeX, y + HEADER_H);
    doc.line(middleX, y + 12.5, codeX, y + 12.5);
    doc.line(codeX, y + 12.5, right, y + 12.5);
    doc.line(codeX, y + 17.8, right, y + 17.8);

    const logoW = 18.7;
    const logoH = logoW / (441 / 363);
    doc.addImage(logo(), "PNG", x + (HEADER_LOGO_W - logoW) / 2, y + (HEADER_H - logoH) / 2, logoW, logoH);

    this.font("bold", 9);
    doc.text("NOMBRE DEL DOCUMENTO:", middleX + 1.8, y + 3.9);
    const title = [
      "REGISTRO DE MODALIDAD Y TEMA O NÚCLEO PROBLÉMICO",
      "DE INVESTIGACIÓN.",
    ];
    this.font("bold", 9);
    this.textLines(title, middleX + 1.8, y + 7.4, 3.55);

    this.font("bold", 9);
    doc.text("PROCEDIMIENTO: TITULACIÓN DE ESTUDIANTES DE GRADO", middleX + 1.8, y + 15.4);
    doc.text("BAJO LA UNIDAD DE INTEGRACIÓN CURRICULAR", middleX + 1.8, y + 18.9);

    this.font("bold", 9);
    doc.text("CÓDIGO: PAT-04-F-002", codeX + 2.1, y + 7.9);
    doc.text("VERSIÓN:   3", codeX + 2.1, y + 16.1);

    this.y = y + HEADER_H;
  }

  newPage(startY = DATA_Y) {
    this.doc.addPage();
    this.header();
    this.y = startY;
  }

  /* --------------------------------------------------------- Franjas grises */

  band(title: string, height = BAND_H) {
    const { doc } = this;
    doc.setFillColor(217, 217, 217);
    doc.rect(MARGIN, this.y, CONTENT_W, height, "FD");
    this.font("bold", 9.8);
    doc.text(title, MARGIN + 2.2, this.y + height - 2.9);
    this.y += height;
  }

  /* ------------------------------------------------------- Datos personales */

  private prepareDataCell(cell: DataCell): PreparedCell {
    const labelWidth = cell.label ? this.measure(cell.label, "bold", DATA_SIZE) : 0;
    const inline = cell.w - DATA_PAD * 2 - (cell.label ? labelWidth + 1.4 : 0);
    const full = cell.w - DATA_PAD * 2;
    let valueLines: string[] = [];
    let below = false;
    if (cell.value) {
      const width = this.measure(cell.value, "normal", DATA_SIZE);
      if (width <= inline) {
        valueLines = [cell.value];
      } else {
        below = true;
        valueLines = width <= full ? [cell.value] : this.wrap(cell.value, full, "normal", DATA_SIZE);
      }
    }
    const textH = below ? 4.8 + valueLines.length * DATA_LINE + 2 : ROW_H;
    const rowHeight = Math.max(ROW_H, cell.minHeight ?? 0, textH);
    return { ...cell, labelWidth, valueLines, below, rowHeight };
  }

  private dataRow(cells: DataCell[]) {
    const { doc } = this;
    const prepared = cells.map((cell) => this.prepareDataCell(cell));
    const height = Math.max(...prepared.map((cell) => cell.rowHeight));
    const y = this.y;

    doc.rect(MARGIN, y, CONTENT_W, height);
    let cellX = MARGIN;
    prepared.forEach((cell, index) => {
      const baseline = y + 4.8;
      if (cell.label) {
        this.font("bold", DATA_SIZE);
        doc.text(cell.label, cellX + DATA_PAD, baseline);
      }
      if (cell.valueLines.length > 0) {
        this.font("normal", DATA_SIZE);
        if (cell.below) {
          this.textLines(cell.valueLines, cellX + DATA_PAD, baseline + DATA_LINE, DATA_LINE);
        } else {
          this.textLines(cell.valueLines, cellX + DATA_PAD + (cell.label ? cell.labelWidth + 1.4 : 0), baseline, DATA_LINE);
        }
      }
      cellX += cell.w;
      if (index < prepared.length - 1) doc.line(cellX, y, cellX, y + height);
    });
    this.y += height;
  }

  private dataHeader() {
    const { doc } = this;
    const y = this.y;
    doc.setFillColor(217, 217, 217);
    doc.rect(MARGIN, y, CONTENT_W, ROW_H, "FD");
    this.font("bold", 10);
    doc.text("DATOS INFORMATIVOS DEL ESTUDIANTE", MARGIN + 2.2, y + 4.9);
    this.y += ROW_H;
  }

  private dataTable(member: PatDocumentMember) {
    const age = ageFrom(member.birthDate);
    // Columnas del modelo: 66 / 52.5 / 56.5 mm (y 66 / 109 en las filas de dos celdas).
    const [c1, c2, c3] = [66, 52.5, 56.5];
    const rest = c2 + c3;
    this.dataHeader();

    this.dataRow([{ label: "Unidad Académica:", value: member.faculty, w: CONTENT_W }]);
    this.dataRow([{ label: "Carrera:", value: member.career, w: CONTENT_W }]);
    this.dataRow([{ label: "Apellidos y nombres del estudiante:", value: member.fullName, w: CONTENT_W }]);
    this.dataRow([
      { label: "Periodo académico:", value: member.academicPeriod ?? "", w: c1 },
      { label: "Nivel:", value: levelText(member.level), w: c2 },
      { label: "Paralelo:", value: member.parallel ?? "", w: c3 },
    ]);
    this.dataRow([
      { label: "Cédula de Ciudadanía / Pasaporte:", value: member.cedula, w: c1 },
      { label: "Fecha de Nacimiento:", value: formatDate(member.birthDate), w: rest },
    ]);
    this.dataRow([
      { label: "Edad:", value: age !== null ? String(age) : "", w: c1 },
      { label: "Sexo / Genero:", value: member.sex, w: c2 },
      { label: "Nacionalidad:", value: member.nationality ?? "", w: c3 },
    ]);
    this.dataRow([
      { label: "Estado Civil:", value: genderedStatus(member.maritalStatus, member.sex), w: c1 },
      { label: "", value: "", w: rest },
    ]);
    this.dataRow([
      { label: "Provincia de residencia:", value: member.province ?? "", w: c1, minHeight: 12 },
      { label: "Cantón de residencia:", value: member.canton ?? "", w: c2, minHeight: 12 },
      { label: "Parroquia de residencia:", value: member.parish ?? "", w: c3, minHeight: 12 },
    ]);
    this.dataRow([
      { label: "1) Correo institucional:", value: member.institutionalEmail, w: 90, minHeight: 12 },
      { label: "2) Correo personal:", value: member.personalEmail, w: CONTENT_W - 90, minHeight: 12 },
    ]);
    this.dataRow([
      { label: "Teléfono Celular:", value: member.phone, w: c1 },
      { label: "Teléfono Convencional:", value: member.landline || "N/A", w: rest },
    ]);
  }

  /* ------------------------------------------------------------- Discapacidad */

  /** Casilla cuadrada con una X si está marcada. */
  private checkBox(x: number, y: number, checked: boolean, size = 3.2) {
    const { doc } = this;
    doc.rect(x, y, size, size);
    if (checked) {
      doc.setLineWidth(0.35);
      doc.line(x + 0.6, y + 0.6, x + size - 0.6, y + size - 0.6);
      doc.line(x + size - 0.6, y + 0.6, x + 0.6, y + size - 0.6);
      doc.setLineWidth(0.2);
    }
  }

  /** "SI ☐  NO ☐" del formato. */
  private yesNo(x: number, baseline: number, value: boolean | undefined) {
    this.font("bold", 8.5);
    this.doc.text("SI", x, baseline);
    this.checkBox(x + 4.2, baseline - 2.7, value === true);
    this.doc.text("NO", x + 10.5, baseline);
    this.checkBox(x + 16.2, baseline - 2.7, value === false);
  }

  private disabilityTable(member: PatDocumentMember) {
    const { doc } = this;
    const x0 = MARGIN;
    const y0 = this.y;
    const leftW = 66;
    const cellW = (CONTENT_W - leftW) / 2;
    const rowH = 12.5;
    const boxW = 6;
    const boxH = 4.6;
    const disabilities = member.disabilities ?? [];
    const totalH = rowH * 4;
    const rows: string[][] = [["Visual", "Física"], ["Auditiva", "Intelectual"], ["Psicosocial", "Lenguaje"], ["Múltiple"]];

    doc.rect(x0, y0, CONTENT_W, totalH);
    doc.line(x0 + leftW, y0, x0 + leftW, y0 + totalH);
    for (let index = 1; index < 4; index++) {
      doc.line(x0 + leftW, y0 + index * rowH, x0 + CONTENT_W, y0 + index * rowH);
    }

    this.font("bold", 9.5);
    doc.text("¿Posee discapacidad?:", x0 + DATA_PAD, y0 + totalH / 2);
    this.yesNo(x0 + DATA_PAD, y0 + totalH / 2 + 7, disabilities.length > 0);

    rows.forEach((row, index) => {
      const rowY = y0 + index * rowH;
      doc.line(x0 + leftW + cellW, rowY, x0 + leftW + cellW, rowY + rowH);
      row.forEach((type, column) => {
        const cellX = x0 + leftW + column * cellW;
        const found = disabilities.find((item) => item.type === type);
        // Dos casillas apiladas: el tipo (X) y su grado (%).
        const boxX = cellX + cellW - 3.5 - boxW;
        const topY = rowY + (rowH - boxH * 2) / 2;
        doc.rect(boxX, topY, boxW, boxH);
        doc.rect(boxX, topY + boxH, boxW, boxH);
        this.font("bold", 7.5);
        doc.text(`${type}:`, cellX + DIS_PAD, topY + 3.2);
        doc.text("Grado de Discapacidad %:", cellX + DIS_PAD, topY + boxH + 3.2);
        if (found) {
          doc.setLineWidth(0.35);
          doc.line(boxX + 1.5, topY + 0.9, boxX + boxW - 1.5, topY + boxH - 0.9);
          doc.line(boxX + boxW - 1.5, topY + 0.9, boxX + 1.5, topY + boxH - 0.9);
          doc.setLineWidth(0.2);
          this.font("normal", 7.5);
          doc.text(String(found.degree), boxX + boxW / 2, topY + boxH + 3.3, { align: "center" });
        }
      });
    });
    this.y = y0 + totalH;

    // Necesidades Educativas Especiales no asociadas a la discapacidad.
    const label = this.wrap(
      "Posee Necesidades Educativas Especiales (NEE) no asociadas a la discapacidad",
      leftW - DATA_PAD * 2,
      "bold",
      9.5,
    );
    const note = "(Legalmente reconocida)";
    const lastW = this.measure(label[label.length - 1] ?? "", "bold", 9.5);
    const noteInline = lastW + 1.2 + this.measure(note, "normal", 9.5) <= leftW - DATA_PAD * 2;
    const labelLines = label.length + (noteInline ? 0 : 1);
    const detailText = member.hasNee && member.neeDetail ? member.neeDetail : "……………";
    const detail = this.wrap(detailText, cellW * 2 - DATA_PAD * 2 - 18, "normal", 9.5);
    const height = Math.max(4.6 + labelLines * 4 + 7, 4.6 + detail.length * 4 + 2);

    doc.rect(x0, this.y, CONTENT_W, height);
    doc.line(x0 + leftW, this.y, x0 + leftW, this.y + height);
    this.font("bold", 9.5);
    this.textLines(label, x0 + DATA_PAD, this.y + 4.6, 4);
    doc.setTextColor(160, 160, 160);
    this.font("normal", 9.5);
    if (noteInline) {
      doc.text(note, x0 + DATA_PAD + lastW + 1.2, this.y + 4.6 + (label.length - 1) * 4);
    } else {
      doc.text(note, x0 + DATA_PAD, this.y + 4.6 + label.length * 4);
    }
    doc.setTextColor(0, 0, 0);
    this.yesNo(x0 + DATA_PAD, this.y + height - 2.6, member.hasNee);

    this.font("bold", 9.5);
    doc.text("Cuál /es:", x0 + leftW + DATA_PAD, this.y + 4.6);
    // Se mide antes de elegir la fuente: measure() cambia la fuente activa.
    const detailX = x0 + leftW + DATA_PAD + this.measure("Cuál /es: ", "bold", 9.5);
    this.font(member.hasNee && member.neeDetail ? "normal" : "bold", 9.5);
    this.textLines(detail, detailX, this.y + 4.6, 4);
    this.y += height;
  }

  /* --------------------------------------------------------------- Aprobación */

  private approvalCell(
    x: number,
    y: number,
    cell: ApprovalCell,
    height: number,
    fill = false,
  ) {
    const { doc } = this;
    const size = cell.size ?? 9;
    const pad = 1.8;
    const width = cell.w - pad * 2;
    if (fill) {
      doc.setFillColor(217, 217, 217);
      doc.rect(x, y, cell.w, height, "FD");
    } else {
      doc.rect(x, y, cell.w, height);
    }
    const lines = cell.text
      .split("\n")
      .flatMap((part) => this.wrap(part, width, cell.bold === false ? "normal" : "bold", size));
    if (lines.length === 0) return;
    const totalTextH = (lines.length - 1) * LINE;
    const firstBaseline =
      cell.valign === "top"
        ? y + 0.55 + size * 0.264
        : y + (height - totalTextH) / 2 + size * 0.134;
    const textX = cell.align === "center" ? x + cell.w / 2 : x + pad;
    this.font(cell.bold === false ? "normal" : "bold", size);
    lines.forEach((line, index) => {
      doc.text(line, textX, firstBaseline + index * LINE, {
        align: cell.align === "center" ? "center" : "left",
      });
    });
  }

  private approvalTable() {
    const { doc } = this;
    const widths = [10, 62.6, 57.5, 44.9];
    // Fila 1: la opción de la carrera (TIC o Unidad de Titulación) con su modalidad y su tema.
    // Fila 2: el examen de carácter complexivo con «No Aplica.», como trae el formato.
    // Con complexivo, la fila 1 queda sin modalidad ni tema.
    const complexivo = this.complexivo;
    const modality = complexivo ? "" : this.data.modality ?? "";
    const careerOption = this.data.careerOption || (complexivo ? TIC_OPTION : this.data.approvalOption) || TIC_OPTION;
    const x0 = MARGIN;
    const headerH = 16.4;

    const header: ApprovalCell[] = [
      { text: "No.", w: widths[0], size: 10, align: "center" },
      {
        text: "OPCIÓN DE APROBACIÓN\nPREVIO A TITULACIÓN",
        w: widths[1],
        size: 10,
        align: "center",
      },
      { text: "MODALIDAD", w: widths[2], size: 10, align: "center" },
      {
        text: "TÍTULO DEL TEMA\nPROPUESTO O NÚCLEO\nPROBLÉMICO",
        w: widths[3],
        size: 10,
        align: "center",
      },
    ];

    doc.rect(x0, this.y, CONTENT_W, headerH);
    let x = x0;
    header.forEach((cell, index) => {
      if (index > 0) doc.line(x, this.y, x, this.y + headerH);
      this.approvalCell(x, this.y, cell, headerH, true);
      x += cell.w;
    });
    this.y += headerH;

    type ApprovalRow = {
      no: string;
      label: string;
      modality: string;
      title: string;
      minHeight: number;
      top?: boolean;
    };

    const rows: ApprovalRow[] = [
      {
        no: "1",
        label: careerOption,
        modality,
        title: complexivo ? "" : this.data.title,
        minHeight: 8,
      },
      {
        no: "2",
        label: COMPLEXIVO_OPTION,
        modality: "No Aplica.",
        title: "",
        minHeight: 8,
      },
    ];

    for (const row of rows) {
      const cells: ApprovalCell[] = [
        { text: row.no, w: widths[0], size: 10, align: "center" },
        { text: row.label, w: widths[1], bold: false, size: 10 },
        {
          text: row.modality,
          w: widths[2],
          bold: false,
          size: 10,
          valign: row.top ? "top" : "middle",
        },
        {
          text: row.title,
          w: widths[3],
          bold: false,
          size: 10,
          valign: row.top ? "top" : "middle",
        },
      ];
      const lines = cells.map((cell) =>
        this.wrap(cell.text, cell.w - 3.6, cell.bold === false ? "normal" : "bold", cell.size ?? 9),
      );
      const height = Math.max(
        row.minHeight,
        2.4 + Math.max(...lines.map((item) => item.length)) * LINE,
      );
      doc.rect(x0, this.y, CONTENT_W, height);
      x = x0;
      cells.forEach((cell, index) => {
        if (index > 0) doc.line(x, this.y, x, this.y + height);
        this.approvalCell(x, this.y, cell, height);
        x += cell.w;
      });
      this.y += height;
    }
  }

  /** Salta de página si lo que sigue no cabe. */
  private ensure(height: number) {
    if (this.y + height > BOTTOM) this.newPage(DATA_Y);
  }

  /* ------------------------------------------------------------- Propuesta */

  /** Texto largo en una caja que continúa en la página siguiente si hace falta. */
  private textSection(title: string, text: string) {
    const { doc } = this;
    const lineHeight = 3.6;
    const size = 8.5;
    this.ensure(BAND_H + 12);
    this.y += 2.5;
    this.band(title);

    const lines = text
      .split(/\n+/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
      .flatMap((paragraph) => this.wrap(paragraph, CONTENT_W - 5, "normal", size));
    let index = 0;
    do {
      const available = BOTTOM - this.y;
      const maxLines = Math.max(1, Math.floor((available - 3) / lineHeight));
      const chunk = lines.slice(index, index + maxLines);
      const height = Math.max(10, 3 + chunk.length * lineHeight);
      doc.rect(MARGIN, this.y, CONTENT_W, height);
      this.font("normal", size);
      this.textLines(chunk, MARGIN + 2.4, this.y + 4, lineHeight);
      this.y += height;
      index += chunk.length;
      if (index < lines.length) {
        this.newPage(DATA_Y);
        this.band(`${title} (CONTINUACIÓN)`);
      }
    } while (index < lines.length);
  }

  /* ---------------------------------------------------- Línea de investigación */

  private researchLineBlock() {
    const { doc } = this;
    const rowH = 6.2;
    const boxW = 16.6;
    this.ensure(BAND_H + rowH * patResearchLines.length + 8);
    this.y += 2.5;
    this.band("LINEA DE INVESTIGACIÓN - ULEAM");
    for (const line of patResearchLines) {
      const label = this.wrap(line, CONTENT_W - boxW - 5, "normal", 8.5);
      const height = Math.max(rowH, 2.6 + label.length * LINE);
      doc.rect(MARGIN, this.y, CONTENT_W, height);
      doc.line(MARGIN + CONTENT_W - boxW, this.y, MARGIN + CONTENT_W - boxW, this.y + height);
      this.font("normal", 8.5);
      this.textLines(label, MARGIN + DATA_PAD, this.y + 4.2, LINE);
      if (!this.complexivo && this.data.researchLine === line) {
        this.checkBox(MARGIN + CONTENT_W - boxW / 2 - 1.8, this.y + height / 2 - 1.8, true, 3.6);
      }
      this.y += height;
    }
    const note = this.complexivo
      ? NOT_APPLICABLE
      : "Seleccionar la línea de investigación institucional que guarde relación directa con el tema de titulación propuesto.";
    this.font("italic", 7.5);
    const noteLines = this.wrap(note, CONTENT_W - 4, "italic", 7.5);
    const noteH = 2.6 + noteLines.length * LINE;
    doc.rect(MARGIN, this.y, CONTENT_W, noteH);
    doc.setTextColor(160, 160, 160);
    this.textLines(noteLines, MARGIN + DATA_PAD, this.y + 4, LINE);
    doc.setTextColor(0, 0, 0);
    this.y += noteH;
  }

  /* --------------------------------------------------------------- Articulación */

  private articulationBlock() {
    const { doc } = this;
    const lineH = 4.6;
    const boxW = 17;
    const padY = 3.5;
    const height = padY * 2 + lineH * patArticulations.length;
    this.ensure(BAND_H + 2.5 + height);
    this.y += 2.5;
    this.band("ARTICULACIÓN DEL TRABAJO DE INTEGRACIÓN CURRICULAR CON FUNCIONES SUSTANTIVAS");
    doc.rect(MARGIN, this.y, CONTENT_W, height);
    const boxX = MARGIN + CONTENT_W - 3.5 - boxW;
    patArticulations.forEach((option, index) => {
      const rowY = this.y + padY + index * lineH;
      this.font("normal", 9);
      doc.text(option.pdfLabel, MARGIN + 3.5, rowY + 3.4);
      doc.rect(boxX, rowY, boxW, lineH);
      if (this.complexivo) {
        this.font("normal", 7.5);
        doc.text(NOT_APPLICABLE, boxX + boxW / 2, rowY + 3.3, { align: "center" });
      }
      // Se marca la casilla de cada articulación que el estudiante indicó.
      if (this.data.articulationDetails[option.value]?.trim()) {
        const cx = boxX + boxW / 2;
        const cy = rowY + lineH / 2;
        doc.setLineWidth(0.35);
        doc.line(cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5);
        doc.line(cx + 1.5, cy - 1.5, cx - 1.5, cy + 1.5);
        doc.setLineWidth(0.2);
      }
    });
    this.y += height;
  }

  private mechanismBlock(member: PatDocumentMember) {
    const { doc } = this;
    this.ensure(BAND_H + 2.5 + 12.4);
    this.y += 2.5;
    this.band("MECANISMO DE DESARROLLO Y PRESENTACIÓN");
    // La instrucción del modelo («Se especifica aquí si…») no se imprime: solo la respuesta.

    // En pareja, cada copia nombra al otro integrante: «Grupal» y, en la línea siguiente, su nombre.
    const partner = member.partnerName ?? this.data.members.find((m) => m !== member)?.fullName;
    const lines =
      this.data.participationType === "GRUPAL" ? (partner ? ["Grupal", partner] : ["Grupal"]) : ["Individual"];
    const answerH = Math.max(8.1, 3.2 + lines.length * 4.6);
    this.ensure(answerH);
    doc.rect(MARGIN, this.y, CONTENT_W, answerH);
    this.font("normal", 9);
    this.textLines(lines, MARGIN + DATA_PAD, this.y + 5.3, 4.6);
    this.y += answerH;
  }

  private tutorBlock() {
    const { doc } = this;
    this.ensure(BAND_H + 2.5 + ROW_H + 14);
    this.y += 2.5;
    this.band("TUTOR/A SOLICITADO/A");
    const na = this.complexivo ? NOT_APPLICABLE : "";
    this.dataRow([{ label: "", value: this.data.requestedTutor || na, w: CONTENT_W }]);

    const title = this.wrap(this.data.requestedTutorTitle || na, CONTENT_W - DATA_PAD * 2, "normal", DATA_SIZE);
    const height = Math.max(13, 4.8 + (title.length + 1) * DATA_LINE + 1.5);
    doc.rect(MARGIN, this.y, CONTENT_W, height);
    this.font("bold", DATA_SIZE);
    doc.text("Título del docente:", MARGIN + DATA_PAD, this.y + 4.8);
    this.font("normal", DATA_SIZE);
    this.textLines(title, MARGIN + DATA_PAD, this.y + 4.8 + DATA_LINE + 1, DATA_LINE);
    this.y += height;
  }

  private signatureBlock(member: PatDocumentMember) {
    const { doc } = this;
    const x0 = 22;
    const width = 166;
    const leftW = 78.9;
    const bandH = 7.8;
    const rowH = 25.4;

    this.ensure(bandH + rowH + 30);
    this.y += 4;
    doc.setFillColor(217, 217, 217);
    doc.rect(x0, this.y, width, bandH, "FD");
    this.font("bold", 9.5);
    doc.text("FIRMA DE RESPONSABILIDAD", x0 + 3.2, this.y + bandH - 2.7);
    this.y += bandH;

    const rowY = this.y;
    doc.rect(x0, rowY, width, rowH);
    doc.line(x0 + leftW, rowY, x0 + leftW, rowY + rowH);

    this.font("bolditalic", 7.8);
    const label = this.wrap(
      "Nombres del estudiante que postula y presenta la propuesta:",
      leftW - 6,
      "bolditalic",
      7.8,
    );
    this.textLines(label, x0 + 3.2, rowY + 4.4, 4);

    if (member.fullName) {
      const nameLines = this.wrap(member.fullName, leftW - 6, "bold", 8.8);
      this.font("bold", 8.8);
      this.textLines(nameLines.slice(0, 3), x0 + 3.2, rowY + 16.1, 3.3);
    }

    this.font("bolditalic", 7.8);
    doc.text("Firma:", x0 + leftW + 3.2, rowY + 4.4);

    const lineY = rowY + 17.5;
    this.dashedLine(x0 + leftW + 4, lineY, x0 + width - 20.5);

    if (member.signature) {
      try {
        const props = doc.getImageProperties(member.signature);
        const maxW = 65;
        const maxH = 12;
        const ratio = Math.min(maxW / props.width, maxH / props.height);
        const imageW = props.width * ratio;
        const imageH = props.height * ratio;
        doc.addImage(
          member.signature,
          "PNG",
          x0 + leftW + (width - leftW - imageW) / 2,
          lineY - imageH - 1.2,
          imageW,
          imageH,
        );
      } catch {
        // Una firma inválida no debe impedir la descarga del formato.
      }
    }

    this.y = rowY + rowH;
  }

  private notes() {
    const start = this.y + 8;
    this.font("italic", 8);
    const note1 = this.wrap(
      "Nota 1: La aprobación preliminar de este formato, la otorgará la Comisión Académica mediante el sistema informático de titulación.",
      178,
      "italic",
      8,
    );
    const note2 = this.wrap(
      "Nota 2: El formato deberá ser llenado y presentado de manera individual por cada estudiante. Deberá estar firmado de forma manuscrita o electrónica, según corresponda. El documento se presentará en formato PDF (escaneado, en caso de firma física) y se cargará en el sistema correspondiente. Asimismo, deberá entregarse un ejemplar para el archivo físico de la Comisión Académica.",
      178,
      "italic",
      8,
    );
    this.textLines(note1, 24, start, 3.5);
    this.textLines(note2, 24, start + note1.length * 3.5, 3.5);
  }

  /* ---------------------------------------------------------------- Montaje */

  /** Todas las páginas de un integrante, en el orden del formato V3. */
  private memberPages(member: PatDocumentMember) {
    this.dataTable(member);
    this.disabilityTable(member);
    this.y += 3;
    this.ensure(40);
    this.approvalTable();
    this.textSection("PROPUESTA DEL TRABAJO DE TITULACIÓN", this.complexivo ? NOT_APPLICABLE : this.data.proposal ?? "");
    this.researchLineBlock();
    this.articulationBlock();
    this.mechanismBlock(member);
    this.tutorBlock();
    this.signatureBlock(member);
    this.notes();
  }

  private finalize() {
    const { doc } = this;
    const total = doc.getNumberOfPages();
    for (let page = 1; page <= total; page++) {
      doc.setPage(page);
      doc.setTextColor(0, 0, 0);
      this.font("normal", 9);
      const label = this.pageLabels[page - 1] ?? `Página ${page} de ${total}`;
      doc.text(label, HEADER_X + 145, HEADER_Y + 21.4, {
        align: "center",
      });
      doc.setTextColor(90, 90, 90);
      this.font("normal", 6.5);
      doc.text("Sistema de Gestión de Titulación ULEAM", MARGIN, FOOTER_Y);
      doc.text(
        `Registro N.º ${this.data.registrationId} · versión ${this.data.version}`,
        PAGE_W - MARGIN,
        FOOTER_Y,
        { align: "right" },
      );
    }
    doc.setTextColor(0, 0, 0);
  }

  build(): ArrayBuffer {
    this.data.members.forEach((member, index) => {
      if (index === 0) {
        this.header();
        this.y = DATA_Y;
      } else {
        this.newPage(DATA_Y);
      }
      const firstPage = this.doc.getNumberOfPages();
      this.memberPages(member);
      const lastPage = this.doc.getNumberOfPages();
      const memberPages = lastPage - firstPage + 1;
      for (let page = firstPage; page <= lastPage; page++) {
        this.pageLabels[page - 1] = `Página ${page - firstPage + 1} de ${memberPages}`;
      }
    });
    this.finalize();
    this.doc.setProperties({
      title: `PAT-04-F-002 · Registro ${this.data.registrationId}`,
      subject: this.data.title,
      creator: "Sistema de Gestión de Titulación ULEAM",
    });
    return this.doc.output("arraybuffer");
  }
}

/** PDF oficial PAT-04-F-002 generado en el servidor (texto real, no imagen). */
export function buildPatPdf(data: PatDocumentData): ArrayBuffer {
  return new PatPdf(data).build();
}
