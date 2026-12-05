import { describe, expect, it, vi } from "vitest";
import { AiError, askSamePurpose, buildMessages, listModels, parseVerdict, pickModel } from "@/lib/ai-topic-check";

const a = { title: "Videovigilancia IP para las tiendas de barrio de Tarqui", problem: "Contexto. El objetivo es instalar cámaras." };
const b = { title: "Monitoreo con cámaras en los negocios de Tarqui", problem: null };

const reply = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

describe("buildMessages", () => {
  it("envía título y objetivo, nada más", () => {
    const user = buildMessages(a, b)[1].content;
    expect(user).toContain("Título: Videovigilancia IP");
    expect(user).toContain("Objetivo: El objetivo es instalar cámaras.");
    expect(user).not.toContain("Contexto.");
  });
});

describe("parseVerdict", () => {
  it("lee el JSON aunque venga con texto alrededor", () => {
    expect(parseVerdict('Claro: {"mismoProposito": true, "motivo": "Ambos vigilan las tiendas."}')).toEqual({
      samePurpose: true,
      reason: "Ambos vigilan las tiendas.",
    });
  });
  it("rechaza respuestas sin el campo", () => {
    expect(() => parseVerdict('{"motivo": "x"}')).toThrow(AiError);
    expect(() => parseVerdict("no sé")).toThrow(AiError);
  });
});

describe("askSamePurpose", () => {
  const config = { apiKey: "k", model: "m" };
  it("devuelve el veredicto", async () => {
    const fetch = reply(200, { choices: [{ message: { content: '{"mismoProposito": false, "motivo": "Otro problema."}' } }] });
    await expect(askSamePurpose({ ...config, fetch }, a, b)).resolves.toEqual({ samePurpose: false, reason: "Otro problema." });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer k");
  });
  it("traduce los errores del servicio", async () => {
    await expect(askSamePurpose({ ...config, fetch: reply(401, {}) }, a, b)).rejects.toMatchObject({ code: "auth" });
    await expect(askSamePurpose({ ...config, fetch: reply(429, {}) }, a, b)).rejects.toMatchObject({ code: "quota" });
    const offline = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(askSamePurpose({ ...config, fetch: offline }, a, b)).rejects.toMatchObject({ code: "network" });
  });
});

describe("listModels", () => {
  it("deja solo los modelos de texto", async () => {
    const fetch = reply(200, { data: [{ id: "whisper-large-v3" }, { id: "llama-3.3-70b-versatile" }, { id: "llama-guard-4" }] });
    await expect(listModels({ apiKey: "k", fetch })).resolves.toEqual(["llama-3.3-70b-versatile"]);
  });
});

describe("pickModel", () => {
  it("respeta el elegido si existe y si no toma el mejor disponible", () => {
    const available = ["gemma2-9b-it", "llama-3.1-8b-instant", "openai/gpt-oss-120b"];
    expect(pickModel(available, "llama-3.1-8b-instant")).toBe("llama-3.1-8b-instant");
    expect(pickModel(available, "llama-3.3-70b-versatile")).toBe("openai/gpt-oss-120b");
    expect(pickModel(["llama-3.3-70b-versatile", "llama-3.1-8b-instant"], null)).toBe("llama-3.3-70b-versatile");
    expect(pickModel(["raro-1"], "otro")).toBe("raro-1");
    expect(pickModel([], "otro")).toBeNull();
  });
});
