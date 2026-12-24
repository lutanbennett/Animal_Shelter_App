import { describe, expect, it } from "vitest";
import { showCoversColumn } from "./covers-column";

describe("showCoversColumn", () => {
  it("is false when no bill covers a month", () => {
    expect(showCoversColumn([{ covers_month: null }, {}])).toBe(false);
    expect(showCoversColumn([])).toBe(false);
  });
  it("is true when one bill covers a month", () => {
    expect(showCoversColumn([{ covers_month: null }, { covers_month: "2026-03-01" }])).toBe(true);
  });
});
