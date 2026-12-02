import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const sent: Record<string, unknown>[] = [];
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: async (options: Record<string, unknown>) => void sent.push(options) }) },
}));

describe("envío de correos", () => {
  beforeEach(() => {
    sent.length = 0;
    process.env.SMTP_USER = "sistema@gmail.com";
    process.env.SMTP_PASSWORD = "clave de prueba";
    delete process.env.MAIL_OUTBOX_FILE;
  });

  it("manda un correo a cada destinatario, como destinatario directo y sin copias al remitente", async () => {
    const { sendMail } = await import("@/lib/mail");
    const result = await sendMail(["victor@live.uleam.edu.ec", "VICTOR@live.uleam.edu.ec", "ana@gmail.com"], {
      subject: "Prueba",
      text: "Hola",
      html: "<p>Hola</p>",
      push: { title: "Prueba", body: "Hola", href: "/" },
    });
    expect(result).toBe("sent");
    expect(sent.map((mail) => mail.to)).toEqual(["victor@live.uleam.edu.ec", "ana@gmail.com"]);
    expect(sent.every((mail) => mail.bcc === undefined)).toBe(true);
    expect(sent.some((mail) => mail.to === "sistema@gmail.com")).toBe(false);
    // Nombre del remitente propio del sistema (no el de la universidad desde un Gmail) y respuesta posible.
    expect(sent[0].from).toBe('"Sistema de Gestión de Titulación" <sistema@gmail.com>');
    expect(sent[0].replyTo).toBe("sistema@gmail.com");
  });
});
