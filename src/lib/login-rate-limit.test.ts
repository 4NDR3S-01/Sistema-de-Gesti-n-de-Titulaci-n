import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp, loginAccountKey } from "@/lib/login-rate-limit";

vi.mock("@/lib/db", () => ({ query: vi.fn() }));

const req = (headers: Record<string, string> = {}) => new Request("http://localhost/api", { headers });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("clave del límite de intentos", () => {
  it("usa la misma clave para los identificadores de una cuenta", () => {
    expect(loginAccountKey(1, "estudiante@live.uleam.edu.ec")).toBe(loginAccountKey(1, "1710034065"));
    expect(loginAccountKey(1, "1710034065")).not.toBe(loginAccountKey(2, "1710034065"));
    expect(loginAccountKey(undefined, "1710034065")).not.toBe(loginAccountKey(1, "1710034065"));
  });
});

describe("clientIp", () => {
  it("ignora las cabeceras si no hay proxy de confianza", () => {
    vi.stubEnv("TRUST_PROXY", "false");
    expect(clientIp(req({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2" }))).toBeUndefined();
  });

  it("con proxy de confianza usa X-Real-IP o la última entrada de X-Forwarded-For", () => {
    vi.stubEnv("TRUST_PROXY", "true");
    expect(clientIp(req({ "x-real-ip": "2.2.2.2" }))).toBe("2.2.2.2");
    // La primera entrada la envía el cliente (falsificable); la última, el proxy.
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 10.0.0.5" }))).toBe("10.0.0.5");
  });
});
