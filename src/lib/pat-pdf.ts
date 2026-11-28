import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { jsPDF } from "jspdf";
import type { PatDocumentData, PatDocumentMember } from "@/lib/pat-document-types";
import { ageFrom, isTic, NOT_APPLICABLE, patArticulations, patResearchLines } from "@/lib/pat-options";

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

/** Fecha ISO AAAA-MM-DD a DD/MM/AAAA. */
function formatDate(value?: string | null): string {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** Etiqueta y valor que comparten una misma celda (etiqueta en negrita). */
type DataCell = {
  label: string;
  value: string;
  w: number;
  labelSize?: number;
  valueSize?: number;
  valueBold?: boolean;
  padX?: number;
};

type PreparedCell = DataCell & {
  labelWidth: number;
  labelSize: number;
  valueLines: string[];
  valueSize: number;
  rowHeight: number;
};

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

  constructor(private data: PatDocumentData) {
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
    doc.text("REVISIÓN:   3", codeX + 2.1, y + 16.1);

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
    const padX = cell.padX ?? DATA_PAD;
    const labelSize = Math.min(cell.labelSize ?? 10, 10);
    const labelWidth = this.measure(cell.label, "bold", labelSize);
    const available = Math.max(8, cell.w - padX * 2 - labelWidth - 1.4);

    let valueSize = cell.valueSize ?? 10;
    let valueLines: string[] = [];
    if (cell.value) {
      let width = this.measure(cell.value, cell.valueBold ? "bold" : "normal", valueSize);
      while (width > available && valueSize > 7) {
        valueSize = Math.max(7, valueSize - 0.25);
        width = this.measure(cell.value, cell.valueBold ? "bold" : "normal", valueSize);
      }
      if (width <= available) {
        valueLines = [cell.value];
      } else {
        valueSize = 7;
        valueLines = this.wrap(cell.value, available, cell.valueBold ? "bold" : "normal", valueSize);
      }
    }
    const rowHeight = Math.max(ROW_H, 2.5 + valueLines.length * LINE);

    return {
      ...cell,
      labelSize,
      labelWidth,
      valueLines,
      valueSize,
      rowHeight,
    };
  }

  private dataRow(cells: DataCell[]) {
    const { doc } = this;
    const prepared = cells.map((cell) => this.prepareDataCell(cell));
    const height = Math.max(...prepared.map((cell) => cell.rowHeight));
    const y = this.y;

    doc.rect(MARGIN, y, CONTENT_W, height);
    let cellX = MARGIN;
    prepared.forEach((cell, index) => {
      const padX = cell.padX ?? DATA_PAD;
      const baseline = y + 4.8;
      this.font("bold", cell.labelSize);
      doc.text(cell.label, cellX + padX, baseline);
      if (cell.valueLines.length > 0) {
        this.font(cell.valueBold ? "bold" : "normal", cell.valueSize);
        const valueX = cellX + padX + cell.labelWidth + 1.4;
        this.textLines(cell.valueLines, valueX, baseline, LINE);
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
    this.dataHeader();

    this.dataRow([{ label: "Unidad Académica:", value: member.faculty, w: CONTENT_W }]);
    this.dataRow([{ label: "Carrera:", value: member.career, w: CONTENT_W }]);
    this.dataRow([{ label: "Apellidos y nombres del estudiante:", value: member.fullName, w: CONTENT_W }]);
    this.dataRow([
      { label: "Periodo académico:", value: "", w: 60 },
      { label: "Nivel:", value: member.level ?? "", w: 60 },
      { label: "Paralelo:", value: member.parallel ?? "", w: 55 },
    ]);
    this.dataRow([
      { label: "Cédula de Ciudadanía / Pasaporte:", value: member.cedula, w: 95 },
      { label: "Fecha de Nacimiento:", value: formatDate(member.birthDate), w: 80 },
    ]);
    this.dataRow([
      { label: "Edad:", value: age !== null ? String(age) : "", w: 50 },
      { label: "Sexo / Género:", value: member.sex, w: 65 },
      { label: "Nacionalidad:", value: member.nationality ?? "", w: 60 },
    ]);
    this.dataRow([{ label: "Estado Civil:", value: member.maritalStatus ?? "", w: CONTENT_W }]);
    this.dataRow([
      { label: "Provincia de residencia:", value: member.province ?? "", w: 60 },
      { label: "Cantón de residencia:", value: member.canton ?? "", w: 56.5 },
      { label: "Parroquia de residencia:", value: member.parish ?? "", w: 58.5 },
    ]);
    this.dataRow([
      { label: "1) Correo institucional:", value: member.institutionalEmail, w: 95 },
      { label: "2) Correo personal:", value: member.personalEmail, w: 80 },
    ]);
    this.dataRow([
      { label: "Teléfono Celular:", value: member.phone, w: 80 },
      { label: "Teléfono Convencional:", value: member.landline, w: 95 },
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
    const leftW = 60;
    const cellW = 57.5;
    const rowH = 12;
    const disabilities = member.disabilities ?? [];
    const totalH = rowH * 4;
    const rows: string[][] = [["Visual", "Física"], ["Auditiva", "Intelectual"], ["Psicosocial", "Lenguaje"], ["Múltiple"]];

    doc.rect(x0, y0, CONTENT_W, totalH);
    doc.line(x0 + leftW, y0, x0 + leftW, y0 + totalH);
    for (let index = 1; index < 4; index++) {
      doc.line(x0 + leftW, y0 + index * rowH, x0 + CONTENT_W, y0 + index * rowH);
    }

    this.font("bold", 9);
    doc.text("¿Posee discapacidad?:", x0 + DATA_PAD, y0 + totalH / 2 - 1.5);
    this.yesNo(x0 + DATA_PAD, y0 + totalH / 2 + 4, disabilities.length > 0);

    rows.forEach((row, index) => {
      const rowY = y0 + index * rowH;
      if (row.length === 2) doc.line(x0 + leftW + cellW, rowY, x0 + leftW + cellW, rowY + rowH);
      row.forEach((type, column) => {
        const cellX = x0 + leftW + column * cellW;
        const found = disabilities.find((item) => item.type === type);
        this.font("bold", 8);
        doc.text(`${type}:`, cellX + DIS_PAD, rowY + 4.6);
        this.checkBox(cellX + cellW - 8, rowY + 1.9, Boolean(found));
        doc.text("Grado de Discapacidad %:", cellX + DIS_PAD, rowY + 9.6);
        if (found) {
          this.font("normal", 8.5);
          doc.text(`${found.degree} %`, cellX + cellW - 3, rowY + 9.6, { align: "right" });
        }
      });
    });
    this.y = y0 + totalH;

    // Necesidades Educativas Especiales no asociadas a la discapacidad.
    const label = this.wrap(
      "Posee Necesidades Educativas Especiales (NEE) no asociadas a la discapacidad (Legalmente reconocida)",
      leftW + cellW - 30,
      "bold",
      8,
    );
    const detail = member.hasNee ? this.wrap(member.neeDetail ?? "", cellW - 6, "normal", 8.5) : [];
    const height = Math.max(12, 3 + Math.max(label.length, detail.length + 1) * LINE);
    doc.rect(x0, this.y, CONTENT_W, height);
    doc.line(x0 + leftW + cellW, this.y, x0 + leftW + cellW, this.y + height);
    this.font("bold", 8);
    this.textLines(label, x0 + DATA_PAD, this.y + 4.2, LINE);
    this.yesNo(x0 + leftW + cellW - 24, this.y + height / 2 + 1.2, member.hasNee);
    this.font("bold", 8);
    doc.text("Cuál /es:", x0 + leftW + cellW + DIS_PAD, this.y + 4.2);
    if (detail.length) {
      this.font("normal", 8.5);
      this.textLines(detail, x0 + leftW + cellW + DIS_PAD, this.y + 4.2 + LINE, LINE);
    }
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
    const tic = isTic(this.data.approvalOption);
    const modality = this.data.modality ?? "";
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
        label: "Trabajo de Integración Curricular",
        modality: tic ? modality : "",
        title: tic ? this.data.title : "",
        minHeight: 8,
      },
      {
        no: "2",
        label: "Unidad de Titulación",
        modality: "No Aplica.",
        title: tic ? "" : this.data.title,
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
    const tic = isTic(this.data.approvalOption);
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
      if (tic && this.data.researchLine === line) {
        this.checkBox(MARGIN + CONTENT_W - boxW / 2 - 1.8, this.y + height / 2 - 1.8, true, 3.6);
      }
      this.y += height;
    }
    const note = tic
      ? "Seleccionar la línea de investigación institucional que guarde relación directa con el tema de titulación propuesto."
      : NOT_APPLICABLE;
    this.font("italic", 7.5);
    const noteLines = this.wrap(note, CONTENT_W - 4, "italic", 7.5);
    const noteH = 2.6 + noteLines.length * LINE;
    doc.rect(MARGIN, this.y, CONTENT_W, noteH);
    this.textLines(noteLines, MARGIN + DATA_PAD, this.y + 4, LINE);
    this.y += noteH;
  }

  /* --------------------------------------------------------------- Articulación */

  private articulationBlock() {
    const { doc } = this;
    const tic = isTic(this.data.approvalOption);
    const labelW = 98;
    this.ensure(BAND_H + 30);
    this.y += 2.5;
    this.band("ARTICULACIÓN DEL TRABAJO DE INTEGRACIÓN CURRICULAR CON FUNCIONES SUSTANTIVAS");
    for (const option of patArticulations) {
      const label = this.wrap(option.pdfLabel, labelW - 4, "bold", 8);
      const value = tic ? this.data.articulationDetails[option.value] ?? "" : NOT_APPLICABLE;
      const valueLines = this.wrap(value, CONTENT_W - labelW - 4, "normal", 8.5);
      const height = Math.max(8, 2.6 + Math.max(label.length, valueLines.length) * LINE);
      doc.rect(MARGIN, this.y, CONTENT_W, height);
      doc.line(MARGIN + labelW, this.y, MARGIN + labelW, this.y + height);
      this.font("bold", 8);
      this.textLines(label, MARGIN + DATA_PAD, this.y + 4.2, LINE);
      this.font("normal", 8.5);
      this.textLines(valueLines, MARGIN + labelW + DATA_PAD, this.y + 4.2, LINE);
      this.y += height;
    }
  }

  private mechanismBlock() {
    const { doc } = this;
    this.ensure(BAND_H + 18);
    this.y += 2.5;
    this.band("MECANISMO DE DESARROLLO Y PRESENTACIÓN");
    const inquiryH = 9;
    doc.rect(MARGIN, this.y, CONTENT_W, inquiryH);
    this.font("normal", 9);
    doc.text(
      "Se especifica aquí si la propuesta será desarrollada de forma individual o en pareja:",
      MARGIN + DATA_PAD,
      this.y + 5.4,
    );
    this.y += inquiryH;

    const answerH = 8.1;
    const answer = this.data.participationType === "GRUPAL" ? "En pareja" : "Individual";
    doc.rect(MARGIN, this.y, CONTENT_W, answerH);
    this.font("normal", 9);
    doc.text(answer, MARGIN + DATA_PAD, this.y + 5.3);
    this.y += answerH;
  }

  private tutorBlock() {
    this.ensure(BAND_H + 18);
    this.y += 2.5;
    this.band("TUTOR/A SOLICITADO/A");
    const rows: [string, string][] = [
      ["Nombres y apellidos del docente:", this.data.requestedTutor || ""],
      ["Título del docente:", this.data.requestedTutorTitle || ""],
    ];
    for (const [label, value] of rows) {
      this.dataRow([{ label, value, w: CONTENT_W }]);
    }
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
    const tic = isTic(this.data.approvalOption);
    this.dataTable(member);
    this.disabilityTable(member);
    this.y += 3;
    this.ensure(40);
    this.approvalTable();
    this.textSection("PROPUESTA DEL TRABAJO DE TITULACIÓN", tic ? this.data.proposal ?? "" : NOT_APPLICABLE);
    this.researchLineBlock();
    this.articulationBlock();
    this.mechanismBlock();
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
