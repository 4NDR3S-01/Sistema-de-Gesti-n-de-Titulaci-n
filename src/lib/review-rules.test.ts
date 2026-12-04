import { describe, expect, it } from "vitest";
import { COMPLEXIVO_OPTION } from "@/lib/pat-options";
import { resubmission, reviewChecklist, similarTitles, titleSimilarity, waitingDays } from "@/lib/review-rules";

const fullData = {
  birthDate: "2001-04-02",
  nationality: "Ecuatoriana",
  maritalStatus: "Soltero/a",
  province: "Manabí",
  canton: "Manta",
  parish: "Tarqui",
  hasNee: false,
} as never;

const words = (n: number) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(" ");

describe("lista de verificación", () => {
  it("todo en orden", () => {
    const items = reviewChecklist({
      approvalOption: "Unidad de Titulación",
      problem: words(900),
      requestedTutor: "Ing. Paola Alcívar Vaca",
      tutorHasTitle: true,
      members: [{ name: "Juan", extra: fullData, signed: true, scanned: false }],
    });
    expect(items.map((item) => item.state)).toEqual(["ok", "ok", expect.any(String), "ok"]);
  });

  it("avisa propuesta corta, firma faltante y tutor fuera del catálogo", () => {
    const items = reviewChecklist({
      approvalOption: "Unidad de Titulación",
      problem: words(300),
      requestedTutor: "Alguien",
      tutorHasTitle: false,
      members: [
        { name: "Juan", extra: fullData, signed: true, scanned: false },
        { name: "Ana", extra: fullData, signed: false, scanned: false },
      ],
    });
    const byKey = Object.fromEntries(items.map((item) => [item.key, item]));
    expect(byKey.words.state).toBe("warning");
    expect(byKey.tutor.state).toBe("warning");
    expect(byKey.signatures.state).toBe("error");
    expect(byKey.signatures.detail).toContain("Ana");
  });

  it("el escaneado cuenta como firma y el complexivo no pide propuesta ni tutor", () => {
    const items = reviewChecklist({
      approvalOption: COMPLEXIVO_OPTION,
      problem: null,
      requestedTutor: null,
      tutorHasTitle: false,
      members: [{ name: "Juan", extra: fullData, signed: false, scanned: true }],
    });
    expect(items.map((item) => item.key)).not.toContain("words");
    expect(items.find((item) => item.key === "signatures")?.state).toBe("ok");
  });
});

describe("reenvío después de una devolución", () => {
  const events = [
    { type: "SUBMITTED", detail: null, created_at: "2026-12-01T10:00:00Z" },
    { type: "RETURNED", detail: "Ajusta el título.", created_at: "2026-12-02T10:00:00Z" },
    { type: "PROPOSAL_UPDATED", detail: null, created_at: "2026-12-02T11:00:00Z", actor_name: "Juan Pérez" },
    { type: "SIGNATURES_RESET", detail: null, created_at: "2026-12-02T11:00:01Z" },
    { type: "SUBMITTED", detail: null, created_at: "2026-12-02T12:00:00Z" },
  ];
  it("dice qué se pidió y qué cambió", () => {
    const result = resubmission([...events].reverse());
    expect(result?.observations).toBe("Ajusta el título.");
    expect(result?.changes).toEqual(["Juan Pérez: actualizó la propuesta"]);
  });
  it("no cuenta firmas ni lo que hizo secretaría después", () => {
    const signed = [...events.slice(0, 3), { type: "SIGNED", detail: null, created_at: "2026-12-02T11:30:00Z" }, events[4]];
    expect(resubmission(signed)?.changes).toEqual(["Juan Pérez: actualizó la propuesta"]);
    expect(resubmission([...events, { type: "APPROVED", detail: null, created_at: "2026-12-03T10:00:00Z" }])).toBeNull();
  });
  it("nada si no lo han reenviado o nunca se devolvió", () => {
    expect(resubmission(events.slice(0, 3))).toBeNull();
    expect(resubmission(events.slice(0, 1))).toBeNull();
  });
});

describe("temas parecidos", () => {
  it("detecta el mismo tema con otras palabras vacías, tildes y plurales", () => {
    expect(
      titleSimilarity("Efecto de la harina de cáscara de plátano en galletas", "Efectos de harina de cascara de platano en las galletas"),
    ).toBe(1);
  });
  it("no confunde temas distintos", () => {
    const others = [
      { id: 2, title: "Sistema web para la gestión de inventarios" },
      { id: 3, title: "Efecto de la harina de cáscara de plátano en galletas artesanales" },
    ];
    expect(similarTitles("Efecto de la harina de cáscara de plátano en galletas", others).map((o) => o.id)).toEqual([3]);
  });
});

it("días de espera", () => {
  expect(waitingDays("2026-12-01T10:00:00Z", Date.parse("2026-12-04T09:00:00Z"))).toBe(2);
  expect(waitingDays(null, Date.now())).toBeNull();
});
