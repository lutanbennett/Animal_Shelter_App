import { test } from "node:test";
import assert from "node:assert/strict";
import { planLoadedBillPhoto as p } from "./lib/bill-refile-plan.mjs";
test("day bill in the wrong month moves", () => {
  const r = p({ date_precision: "day", bill_date: "2026-11-03" }, ["2026", "2026-12"]);
  assert.equal(r.action, "move"); assert.deepEqual(r.target, ["2026", "2026-11"]);
});
test("day bill in the right month is right", () => assert.equal(p({ date_precision: "day", bill_date: "2026-11-03" }, ["2026", "2026-11"]).action, "right"));
test("month bill: right folder is right, wrong one moves", () => {
  assert.equal(p({ date_precision: "month", bill_period: "2026-10-01" }, ["2026", "2026-10"]).action, "right");
  assert.equal(p({ date_precision: "month", bill_period: "2026-10-01" }, ["2026", "2026-09"]).action, "move");
});
test("year bill: its year folder is right, another year moves", () => {
  assert.equal(p({ date_precision: "year", bill_period: "2025-01-01" }, ["2025"]).action, "right");
  assert.equal(p({ date_precision: "year", bill_period: "2025-01-01" }, ["2025", "2025-06"]).action, "right");
  assert.equal(p({ date_precision: "year", bill_period: "2025-01-01" }, ["2026", "2026-06"]).action, "move");
});
test("undated bill is skipped", () => assert.equal(p({ date_precision: "none" }, ["2026", "2026-01"]).action, "skip"));
test("year changes too", () => assert.equal(p({ date_precision: "day", bill_date: "2026-01-02" }, ["2025", "2025-12"]).action, "move"));
