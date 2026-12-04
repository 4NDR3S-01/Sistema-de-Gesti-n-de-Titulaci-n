import { describe, expect, it } from "vitest";
import { mailTemplates } from "@/lib/mail-templates";

const base = "https://gestion.example.edu.ec";

describe("plantillas de correo", () => {
  it("la invitación nombra a quien invita, el tema y enlaza al registro", () => {
    const mail = mailTemplates.invitation({ base, inviter: "Juan Pérez", title: "Sistema web de titulación" });
    expect(mail.subject).toContain("Juan Pérez");
    expect(mail.text).toContain("Sistema web de titulación");
    expect(mail.html).toContain(`${base}/registro-pat-2`);
  });

  it("la devolución incluye las observaciones de secretaría", () => {
    const mail = mailTemplates.returned({ base, title: "Tema", observations: "Ajustar el título" });
    expect(mail.subject.toLowerCase()).toContain("devuelto");
    expect(mail.text).toContain("Ajustar el título");
  });

  it("el tribunal trae fecha, hora y lugar", () => {
    const mail = mailTemplates.tribunalAssigned({ base, title: "Tema", date: "2026-12-15", time: "09:30", place: "Auditorio" });
    expect(mail.text).toContain("Auditorio");
    expect(mail.text).toContain("09:30");
    expect(mail.text).toMatch(/15 de diciembre/);
  });

  it("el correo dice qué pasó en una etiqueta y lleva un botón claro", () => {
    const mail = mailTemplates.approved({ base, title: "Tema", observations: null });
    expect(mail.html).toContain("Tema aprobado");
    expect(mail.html).toMatch(/<a [^>]*href="https:\/\/gestion\.example\.edu\.ec\/registro-pat-2"/);
  });

  it("escapa el HTML de lo que escriben las personas", () => {
    const mail = mailTemplates.returned({ base, title: "<b>x</b>", observations: "<script>alert(1)</script>" });
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
  });

  it("cada aviso tiene asunto, texto y HTML", () => {
    const all = [
      mailTemplates.invitation({ base, inviter: "A", title: "T" }),
      mailTemplates.invitationAnswered({ base, member: "B", title: "T", accepted: true }),
      mailTemplates.invitationAnswered({ base, member: "B", title: "T", accepted: false }),
      mailTemplates.teammateRemoved({ base, leader: "A", title: "T" }),
      mailTemplates.teammateLeft({ base, member: "B", title: "T" }),
      mailTemplates.submittedToStaff({ base, students: "A y B", title: "T", registrationId: 4 }),
      mailTemplates.submittedToStudent({ base, title: "T" }),
      mailTemplates.returned({ base, title: "T", observations: "O" }),
      mailTemplates.approved({ base, title: "T", observations: null }),
      mailTemplates.tribunalAssigned({ base, title: "T", date: "2026-12-15", time: "09:30", place: "P" }),
      mailTemplates.tribunalRemoved({ base, title: "T" }),
      mailTemplates.registrationDeleted({ base, title: "T" }),
      mailTemplates.draftDeleted({ base, leader: "A", title: "T" }),
    ];
    for (const mail of all) {
      expect(mail.subject.length).toBeGreaterThan(5);
      expect(mail.text.length).toBeGreaterThan(20);
      expect(mail.html).toContain("Gestión de Titulación");
      // Texto de vista previa (preheader) y sin la frase de remitente automático que filtran los antispam.
      expect(mail.html).toContain('class="preheader"');
      expect(mail.html).not.toContain("No respondas");
    }
  });
});
