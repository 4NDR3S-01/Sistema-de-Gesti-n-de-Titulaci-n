import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { jsPDF } from "jspdf";
import type { ActaContext, ResultRow } from "@/lib/data/defense-results";
import { attemptLabel, gradeInWords, OUTCOME_LABELS } from "@/lib/defense-grading";

/* Acta de defensa en A4. No hay formato oficial cargado: sigue el estilo del formato PAT
 * (logo, títulos en negrita, tabla con bordes finos) para que se reconozca como documento ULEAM. */
const PAGE_W = 210;
const MARGIN = 22;
const CONTENT_W = PAGE_W - MARGIN * 2;
const INK: [number, number, number] = [25, 31, 40];
const MUTED: [number, number, number] = [95, 105, 120];
const LINE_H = 5.2;

let logoCache: string | null = null;
function logo(): string {
  logoCache ??= `data:image/png;base64,${readFileSync(join(process.cwd(), "public/brand/uleam-logo.png")).toString("base64")}`;
  return logoCache;
}

const comma = (value: number) => value.toFixed(2).replace(".", ",");

/** «2026-12-03» → «jueves 3 de diciembre de 2026». */
function longDate(date: string) {
  return new Intl.DateTimeFormat("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

export function buildActaPdf(result: ResultRow, context: ActaContext, retryAllowed: boolean): ArrayBuffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 16;

  const text = (
    value: string,
    x: number,
    size: number,
    style: "normal" | "bold" = "normal",
    color = INK,
    align: "left" | "center" | "right" = "left",
  ) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(value, x, y, { align });
  };
  const paragraph = (value: string, size = 10.5, style: "normal" | "bold" = "normal") => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(value, CONTENT_W) as string[];
    doc.text(lines, MARGIN, y, { align: "justify", maxWidth: CONTENT_W, lineHeightFactor: 1.45 });
    y += lines.length * LINE_H + 2.5;
  };

  // Encabezado
  doc.addImage(logo(), "PNG", MARGIN, y - 4, 48, 14, "uleam-logo", "FAST");
  y += 1;
  text(context.faculty, PAGE_W - MARGIN, 8.5, "bold", MUTED, "right");
  y += 4.2;
  text(`Carrera de ${context.career}`, PAGE_W - MARGIN, 8.5, "normal", MUTED, "right");
  y += 9;
  doc.setDrawColor(0, 87, 138);
  doc.setLineWidth(0.6);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 11;

  text("ACTA DE DEFENSA DEL TRABAJO DE TITULACIÓN", PAGE_W / 2, 13.5, "bold", INK, "center");
  y += 6;
  text(`${result.acta_number} · ${attemptLabel(result.attempt)}`, PAGE_W / 2, 9.5, "normal", MUTED, "center");
  y += 11;

  const id = context.cedula ? `, con cédula de ciudadanía n.º ${context.cedula}` : "";
  const modality = context.modality ? `, modalidad ${context.modality.replace(/\.+$/, "")}` : "";
  const partners = context.partners.length ? ` El trabajo se realizó junto con ${context.partners.join(" y ")}.` : "";
  paragraph(
    `En la ciudad de Manta, el ${longDate(result.defense_date)}, a las ${result.defense_time}, en ${result.place ?? "el lugar señalado"}, ` +
      `se reunió el tribunal designado para la defensa del trabajo de titulación «${context.title}», presentado por ${context.student}${id}, ` +
      `estudiante de la carrera de ${context.career} de la ${context.faculty}, en la opción ${context.option}${modality}.${partners}`,
  );

  if (result.outcome === "APPROVED" || result.outcome === "FAILED") {
    paragraph(
      "Luego de la exposición y las preguntas del tribunal, sus miembros asignaron las siguientes calificaciones, sobre diez (10):",
    );
    y += 1;
    const oralWeight = 100 - result.written_weight;
    const rows: [string, string, string, boolean][] = [
      ["Trabajo escrito", `${result.written_weight} %`, comma(result.written_grade ?? 0), false],
      [`Defensa oral: ${result.president ?? "Presidente/a"} (presidente/a)`, "", comma(result.oral_president ?? 0), false],
      [`Defensa oral: ${result.member_one ?? "Miembro"} (miembro)`, "", comma(result.oral_member_one ?? 0), false],
      [`Defensa oral: ${result.member_two ?? "Miembro"} (miembro)`, "", comma(result.oral_member_two ?? 0), false],
      ["Promedio de la defensa oral", `${oralWeight} %`, comma(result.oral_grade ?? 0), false],
      ["Nota final", "", comma(result.final_grade ?? 0), true],
    ];
    const cols = [CONTENT_W - 50, 22, 28];
    const rowH = 8;
    doc.setLineWidth(0.25);
    doc.setDrawColor(160, 168, 180);
    // Cabecera de la tabla
    doc.setFillColor(234, 243, 249);
    doc.rect(MARGIN, y, CONTENT_W, rowH, "FD");
    y += 5.4;
    text("Componente", MARGIN + 3, 9.5, "bold");
    text("Peso", MARGIN + cols[0] + cols[1] / 2, 9.5, "bold", INK, "center");
    text("Nota", MARGIN + cols[0] + cols[1] + cols[2] / 2, 9.5, "bold", INK, "center");
    y += 2.6;
    for (const [label, weight, grade, strong] of rows) {
      if (strong) {
        doc.setFillColor(244, 246, 249);
        doc.rect(MARGIN, y, CONTENT_W, rowH, "FD");
      } else doc.rect(MARGIN, y, CONTENT_W, rowH);
      doc.line(MARGIN + cols[0], y, MARGIN + cols[0], y + rowH);
      doc.line(MARGIN + cols[0] + cols[1], y, MARGIN + cols[0] + cols[1], y + rowH);
      y += 5.4;
      text(label, MARGIN + 3, 9.5, strong ? "bold" : "normal");
      text(weight, MARGIN + cols[0] + cols[1] / 2, 9.5, "normal", INK, "center");
      text(grade, MARGIN + cols[0] + cols[1] + cols[2] / 2, 9.5, strong ? "bold" : "normal", INK, "center");
      y += 2.6;
    }
    y += 8;
    const final = result.final_grade ?? 0;
    paragraph(
      `Nota final: ${comma(final)} (${gradeInWords(final)}) sobre diez. La nota mínima para aprobar es ${comma(result.pass_grade)}. ` +
        `Resultado: ${OUTCOME_LABELS[result.outcome].toUpperCase()}.`,
      10.5,
      "bold",
    );
  } else {
    paragraph(
      `${context.student} no se presentó a la hora señalada. El tribunal deja constancia de su inasistencia, que cuenta como una defensa no aprobada.`,
    );
  }

  if (result.outcome === "FAILED" || result.outcome === "ABSENT") {
    paragraph(
      retryAllowed
        ? "De acuerdo con las reglas vigentes, el estudiante tiene derecho a una nueva defensa, que secretaría programará y notificará."
        : "Con esta defensa se agotaron las oportunidades permitidas.",
    );
  }
  if (result.observations) paragraph(`Observaciones: ${result.observations}`);

  // Las cinco firmas necesitan unos 80 mm: si no caben, van en otra página.
  if (y > 190) {
    doc.addPage();
    y = 30;
  }
  y += 2;
  paragraph("Para constancia de lo actuado, firman:");

  // Firmas en dos columnas
  const signers: [string, string][] = [
    [result.president ?? "", "Presidente/a del tribunal"],
    [result.member_one ?? "", "Miembro del tribunal"],
    [result.member_two ?? "", "Miembro del tribunal"],
    [result.tutor ?? "", "Tutor/a"],
    ["", "Secretaría académica (certifica)"],
  ];
  const colW = (CONTENT_W - 16) / 2;
  y += 14;
  signers.forEach(([name, role], index) => {
    const column = index % 2;
    // La última (secretaría) va sola y centrada.
    const alone = index === signers.length - 1 && column === 0;
    const x = alone ? MARGIN + (CONTENT_W - colW) / 2 : MARGIN + column * (colW + 16);
    if (index > 0 && column === 0) y += 24;
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.3);
    doc.line(x, y, x + colW, y);
    const save = y;
    y += 4.6;
    text(name || " ", x + colW / 2, 9.5, "bold", INK, "center");
    y += 4.4;
    text(role, x + colW / 2, 8.5, "normal", MUTED, "center");
    y = save;
  });

  // Pie
  y = 287;
  doc.setDrawColor(210, 215, 222);
  doc.setLineWidth(0.2);
  doc.line(MARGIN, y - 4.5, PAGE_W - MARGIN, y - 4.5);
  const issued = new Intl.DateTimeFormat("es-EC", { dateStyle: "long", timeStyle: "short", timeZone: "America/Guayaquil" }).format(
    new Date(),
  );
  text(`Generado por el Sistema de Gestión de Titulación de la ULEAM el ${issued}`, MARGIN, 7.5, "normal", MUTED);
  text(result.acta_number ?? "", PAGE_W - MARGIN, 7.5, "bold", MUTED, "right");

  return doc.output("arraybuffer");
}
