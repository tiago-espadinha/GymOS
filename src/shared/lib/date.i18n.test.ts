import { describe, expect, it } from "vitest";
import { formatDate, formatDayMonth } from "./date";

// Formats the older date tests don't cover; the rest are pinned in date.test.ts and domain/sessions.test.ts.
describe("English dates stay as they were", () => {
  it("keeps the compact US-style date", () => expect(formatDate("2026-05-04")).toBe("May 4, 26"));
  it("keeps day-first dates, with the year outside the current one", () => {
    expect(formatDayMonth("2026-05-04", "2026-06-01")).toBe("4 May");
    expect(formatDayMonth("2023-11-27", "2026-06-01")).toBe("27 Nov 2023");
  });
});
