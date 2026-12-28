// A utility bill covers a month, and the database keeps the FIRST of it (0305 utility_bills.covers_month check).
import test from "node:test";
import assert from "node:assert/strict";
import { coversMonthDate, monthInputValue, readingClash, readingDate, readingStart } from "./utility.ts";

test("a month input value becomes the first of that month", () => {
  assert.equal(coversMonthDate("2026-10"), "2026-10-01");
  assert.equal(coversMonthDate("2026-02"), "2026-02-01");
});
test("any day in the month becomes the first", () => {
  assert.equal(coversMonthDate("2026-10-17"), "2026-10-01");
});
test("anything else is refused", () => {
  for (const v of ["", null, undefined, "2026-13", "2026-00", "10-2026", "2026-1", "2026-10-1", "2026-10-171"]) assert.equal(coversMonthDate(v), null, String(v));
});
test("a stored month reads back as a month input value", () => {
  assert.equal(monthInputValue("2026-10-01"), "2026-10");
  assert.equal(monthInputValue(null), "");
});

test("the covered month wins over the date paid, as its last day", () => {
  assert.equal(readingDate("2026-08-01", "2026-09-30"), "2026-08-31");
  assert.equal(readingDate("2024-02-01", "2024-04-02"), "2024-02-29");
  assert.equal(readingDate("2025-09-01", null, "2025-11-01"), "2025-09-30");
});
test("with no covered month the reading falls back to the first date there is", () => {
  assert.equal(readingDate(null, "2026-09-12"), "2026-09-12");
  assert.equal(readingDate("", null, "2026-09-13"), "2026-09-13");
  assert.equal(readingDate(null, null), null);
});
test("an opening date later than the filed date is left out", () => {
  assert.equal(readingStart("2026-07-31", "2026-08-31"), "2026-07-31");
  assert.equal(readingStart("2026-09-02", "2026-08-31"), null);
  assert.equal(readingStart(null, "2026-08-31"), null);
});
test("a second bill's reading for one meter and month is refused; this bill's own and a voided bill's are not", () => {
  const held = [{ id: "a", period_end: "2026-08-31", voided: false }];
  assert.deepEqual(readingClash("2026-08-31", held, []), { clash: true });
  assert.deepEqual(readingClash("2026-08-31", [{ ...held[0], period_end: "2026-08-14" }], []), { clash: true });
  assert.deepEqual(readingClash("2026-08-31", held, ["a"]), { clash: false, replace: "a" });
  assert.deepEqual(readingClash("2026-08-31", [{ ...held[0], voided: true }], []), { clash: false, replace: "a" });
  assert.deepEqual(readingClash("2026-09-30", held, []), { clash: false, replace: null });
});
