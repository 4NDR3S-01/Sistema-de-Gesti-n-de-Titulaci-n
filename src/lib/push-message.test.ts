import { describe, expect, it } from "vitest";
import { fcmMessage } from "@/lib/push-message";

describe("mensaje de notificación push", () => {
  it("lleva título, texto y la ruta a abrir, con prioridad alta en Android", () => {
    const message = fcmMessage("tok-1", { title: "Tema aprobado", body: "Secretaría aprobó tu tema.", href: "/registro-pat-2" });
    expect(message.message.token).toBe("tok-1");
    expect(message.message.notification).toEqual({ title: "Tema aprobado", body: "Secretaría aprobó tu tema." });
    expect(message.message.data).toEqual({ href: "/registro-pat-2" });
    expect(message.message.android.priority).toBe("high");
    expect(message.message.android.notification.channel_id).toBe("avisos");
  });

  it("recorta textos largos para que quepan en la notificación", () => {
    const message = fcmMessage("t", { title: "x".repeat(200), body: "y".repeat(500), href: "/" });
    expect(message.message.notification.title.length).toBeLessThanOrEqual(80);
    expect(message.message.notification.body.length).toBeLessThanOrEqual(240);
  });
});
