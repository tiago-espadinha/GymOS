import { describe, expect, it } from "vitest";
import { plural } from "./plural";

const forms = { one: "one", other: "other" };

describe("plural", () => {
  it("uses the language's own rules", () => {
    for (const lang of ["en", "es", "pt"] as const) {
      expect(plural(lang, 1, forms)).toBe("one");
      expect(plural(lang, 2, forms)).toBe("other");
      expect(plural(lang, 0, forms)).toBe("other");
    }
  });
});
