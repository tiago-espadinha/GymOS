import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyLang, formatNumber, getLang, loadLang, localDecimal, loadLangChoice, saveLangChoice } from "./lang";

let store: Map<string, string>;
let root: { lang: string };

const setDevice = (languages: string[]) => vi.stubGlobal("navigator", { languages, language: languages[0] });

beforeEach(() => {
  store = new Map();
  root = { lang: "" };
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  vi.stubGlobal("document", { documentElement: root });
  setDevice(["en-US"]);
});

describe("loadLang", () => {
  it("follows the device: es-* gives Spanish, pt-* Portuguese, anything else English", () => {
    const expected = [
      [["es-MX"], "es"],
      [["pt-BR"], "pt"],
      [["pt-PT"], "pt"],
      [["fr-FR"], "en"],
      [["en-US"], "en"],
      [[], "en"],
    ] as const;
    for (const [langs, lang] of expected) {
      setDevice([...langs]);
      expect(loadLang()).toBe(lang);
    }
  });
  it("lets a stored choice beat the device", () => {
    setDevice(["es-ES"]);
    store.set("gym:lang", JSON.stringify("pt"));
    expect(loadLang()).toBe("pt");
  });
  it("survives garbage and unknown stored values", () => {
    store.set("gym:lang", "{not json");
    expect(loadLang()).toBe("en");
    store.set("gym:lang", JSON.stringify("fr"));
    expect(loadLang()).toBe("en");
    setDevice(["pt-PT"]);
    expect(loadLang()).toBe("pt");
  });
});

describe("applyLang", () => {
  it("sets <html lang>", () => {
    applyLang("en");
    expect(root.lang).toBe("en");
  });
});

describe("saveLangChoice", () => {
  it("stores the choice, switches the language and the page's lang", () => {
    expect(saveLangChoice("en")).toBe(true);
    expect(store.get("gym:lang")).toBe('"en"');
    expect(getLang()).toBe("en");
    expect(root.lang).toBe("en");
    expect(loadLangChoice()).toBe("en");
  });
  it("stores Device as a choice that follows the device", () => {
    saveLangChoice("device");
    expect(loadLangChoice()).toBe("device");
    expect(loadLang()).toBe("en");
  });
  it("reports a refused write and leaves the language alone", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    });
    expect(saveLangChoice("en")).toBe(false);
    expect(root.lang).toBe("");
  });
  it("reads an unknown stored value as Device", () => {
    store.set("gym:lang", JSON.stringify("fr"));
    expect(loadLangChoice()).toBe("device");
  });
});

describe("localDecimal", () => {
  it("writes the decimal comma for Spanish and Portuguese, and only there", () => {
    expect(localDecimal("82.5", "es")).toBe("82,5");
    expect(localDecimal("82.5", "pt")).toBe("82,5");
    expect(localDecimal("82.5", "en")).toBe("82.5");
  });
  it("keeps a trailing point being typed and whole numbers as they are", () => {
    expect(localDecimal("82.", "es")).toBe("82,");
    expect(localDecimal("82", "es")).toBe("82");
    expect(localDecimal("", "es")).toBe("");
  });
});

describe("English output", () => {
  it("groups numbers with commas", () => expect(formatNumber(5022)).toBe("5,022"));
});
