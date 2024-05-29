import { describe, expect, it } from "vitest";
import { resolveLang, AVAILABLE_LANGS, type Lang } from "./locales";

const ALL: readonly Lang[] = ["en", "es", "pt"];

describe("resolveLang", () => {
  it("resolves es and pt device languages when available", () => {
    expect(resolveLang(null, ["es-MX"], ALL)).toBe("es");
    expect(resolveLang(null, ["pt-BR", "en"], ALL)).toBe("pt");
    expect(resolveLang(null, ["PT_pt"], ALL)).toBe("pt");
  });
  it("takes the first device language that is available", () => {
    expect(resolveLang(null, ["fr-FR", "es-ES"], ALL)).toBe("es");
  });
  it("falls back to English for other or empty device languages", () => {
    expect(resolveLang(null, ["fr-FR", "de"], ALL)).toBe("en");
    expect(resolveLang(null, [], ALL)).toBe("en");
  });
  it("lets a stored choice override the device", () => {
    expect(resolveLang("es", ["en-US"], ALL)).toBe("es");
    expect(resolveLang("en", ["pt-PT"], ALL)).toBe("en");
  });
  it("ignores an unknown stored value", () => {
    for (const bad of ["fr", "xx", "", 42, {}, null, undefined]) expect(resolveLang(bad, ["pt-PT"], ALL)).toBe("pt");
    expect(resolveLang("fr", ["de"], ALL)).toBe("en");
  });
  it("offers every language by default", () => {
    expect(AVAILABLE_LANGS).toEqual(["en", "es", "pt"]);
    expect(resolveLang("es", ["pt-PT"])).toBe("es");
    expect(resolveLang(null, ["es-MX"])).toBe("es");
    expect(resolveLang(null, ["pt-BR"])).toBe("pt");
    expect(resolveLang(null, ["fr"])).toBe("en");
  });
  it("ignores a language that is not in the available list", () => {
    expect(resolveLang("es", ["pt-PT"], ["en", "pt"])).toBe("pt");
  });
});
