import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyLang, formatNumber, loadLang } from "./lang";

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
  it("resolves to English on any device while only English exists", () => {
    for (const langs of [["en-US"], ["fr-FR"], ["es-ES"], ["pt-PT"], []]) {
      setDevice(langs);
      expect(loadLang()).toBe("en");
    }
  });
  it("survives garbage and unknown stored values", () => {
    store.set("gym:lang", "{not json");
    expect(loadLang()).toBe("en");
    store.set("gym:lang", JSON.stringify("fr"));
    expect(loadLang()).toBe("en");
  });
});

describe("applyLang", () => {
  it("sets <html lang>", () => {
    applyLang("en");
    expect(root.lang).toBe("en");
  });
});

describe("English output", () => {
  it("groups numbers with commas", () => expect(formatNumber(5022)).toBe("5,022"));
});
