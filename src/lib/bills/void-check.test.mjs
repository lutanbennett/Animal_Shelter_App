import test from "node:test";
import assert from "node:assert/strict";
import { checkVoid, lookalikeWindow, addDays } from "./void-check.ts";

test("a void needs a reason, which is stored trimmed", () => {
  assert.equal(checkVoid("b", "  ", "").key, "reasonNeeded");
  assert.deepEqual(checkVoid("b", " typo ", ""), { ok: true, reason: "typo", duplicateOf: null });
});
test("a bill cannot be the duplicate of itself", () => {
  assert.equal(checkVoid("b", "dup", "b").key, "notItself");
  assert.equal(checkVoid("b", "dup", "a").duplicateOf, "a");
});
test("addDays crosses month and year ends", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});
test("the lookalike window widens by three days, and by the period for a month or year", () => {
  assert.deepEqual(lookalikeWindow("day", "2026-06-10"), { gte: "2026-06-07", lte: "2026-06-13" });
  assert.deepEqual(lookalikeWindow("month", "2026-06-01"), { gte: "2026-05-29", lte: "2026-07-04" });
  assert.deepEqual(lookalikeWindow("year", "2026-01-01"), { gte: "2025-12-29", lte: "2027-01-04" });
});
