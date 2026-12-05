import { beforeEach, describe, expect, it, vi } from "vitest";
import { maskSecret, open, seal } from "@/lib/secret-box";

vi.mock("server-only", () => ({}));

describe("secret-box", () => {
  beforeEach(() => vi.stubEnv("AUTH_SECRET", "secreto-de-prueba"));
  it("cifra y descifra", () => {
    const sealed = seal("gsk_abcdef123456");
    expect(sealed).not.toContain("abcdef");
    expect(open(sealed)).toBe("gsk_abcdef123456");
  });
  it("con otra AUTH_SECRET no se puede abrir", () => {
    const sealed = seal("gsk_abcdef123456");
    vi.stubEnv("AUTH_SECRET", "otra");
    expect(open(sealed)).toBeNull();
  });
  it("muestra solo el inicio y el final", () => {
    expect(maskSecret("gsk_abcdef123456")).toBe("gsk_…3456");
  });
});
