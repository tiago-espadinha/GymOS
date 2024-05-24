import { describe, expect, it } from "vitest";
import { en, type Dictionary } from "./dictionary";

describe("Dictionary", () => {
  it("rejects a dictionary with a missing key at type-check time", () => {
    // @ts-expect-error `count.set` is missing, so `npx tsc -b` fails without this directive
    const incomplete: Dictionary = { count: {} };
    expect(incomplete).toBeDefined();
    const complete: Dictionary = en;
    expect(complete.count.set.one).toBe("set");
  });
});
