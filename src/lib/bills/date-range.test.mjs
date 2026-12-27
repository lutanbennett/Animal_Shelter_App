import test from "node:test";
import assert from "node:assert/strict";
import { billDateRangeFilter } from "./date-range.ts";

test("no range, no filter", () => assert.equal(billDateRangeFilter("", "", true), ""));
test("range starting mid-month still catches that month", () => {
  const f = billDateRangeFilter("2026-06-15", "2026-08-31", false);
  assert.ok(f.includes("bill_period.gte.2026-06-01"));
  assert.ok(f.includes("bill_period.lte.2026-08-31"));
});
test("a range crossing a year catches both years", () => {
  const f = billDateRangeFilter("2025-12-20", "2026-01-10", false);
  assert.ok(f.includes("date_precision.eq.year,bill_period.gte.2025-01-01,bill_period.lte.2026-01-10"));
});
test("day bills keep their own test; undated only when asked", () => {
  assert.ok(billDateRangeFilter("2026-06-01", "", false).startsWith("and(bill_date.gte.2026-06-01)"));
  assert.ok(!billDateRangeFilter("2026-06-01", "", false).includes("none"));
  assert.ok(billDateRangeFilter("2026-06-01", "", true).endsWith("date_precision.eq.none"));
});
