import { describe, expect, it } from "vitest";
import { financialYearRange, queueRange } from "./financial-year";

describe("financialYearRange", () => {
  it("Thailand 2026 is the calendar year", () => expect(financialYearRange(2026, 1)).toEqual({ from: "2026-01-01", to: "2026-12-31" }));
  it("Australia 2026 runs July to June", () => expect(financialYearRange(2026, 7)).toEqual({ from: "2026-07-01", to: "2027-06-30" }));
  it("handles a leap February end", () => expect(financialYearRange(2023, 3)).toEqual({ from: "2023-03-01", to: "2024-02-29" }));
});
describe("queueRange", () => {
  it("no range behaves as today", () => expect(queueRange({}, 1)).toEqual({ from: null, to: null }));
  it("fy resolves", () => expect(queueRange({ fy: "2026" }, 7)).toEqual({ from: "2026-07-01", to: "2027-06-30" }));
  it("explicit from/to win", () => expect(queueRange({ fy: "2026", from: "2026-02-01" }, 1)).toEqual({ from: "2026-02-01", to: "2026-12-31" }));
  it("ignores junk", () => expect(queueRange({ fy: "abc", from: "x" }, 1)).toEqual({ from: null, to: null }));
});
