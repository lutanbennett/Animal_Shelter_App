import test from "node:test";
import assert from "node:assert/strict";
import { monthSlices } from "./month-slices.ts";
import { utilityForecast } from "./utility-forecast.ts";

const kind = (kind_id, label, avg, extra = {}) => ({ kind_id, label, labels: null, is_parent: false, monthly_average: avg, billed_months: 3, ...extra });
const kinds = [kind("u", "Utilities", null, { is_parent: true }), kind("e", "Electricity", "3000", { labels: { label: { th: "ค่าไฟ" } } }), kind("w", "Water", 300)];
const line = (extra) => ({ id: "1", label: "Rent", labels: null, monthly_amount: 1, note: null, active: true, starts_on: null, ends_on: null, bill_kind_id: null, ...extra });
const amounts = (r) => r.rows.map((x) => x.amount);

test("monthSlices cuts at month ends and keeps the window's ends", () => {
  assert.deepEqual(monthSlices("2026-12-28", "2027-02-10"), [
    { from: "2026-12-28", to: "2026-12-31" },
    { from: "2027-01-01", to: "2027-01-31" },
    { from: "2027-02-01", to: "2027-02-10" },
  ]);
});

test("each utility is estimated from its average, by the day", () => {
  const r = utilityForecast(kinds, [], "2026-04-16", "2026-05-31");
  assert.deepEqual(amounts(r), [1650, 3300]);
  assert.ok(r.rows.every((x) => x.basis === "estimated"));
});

test("a typed line stands in for its utility, only while it applies", () => {
  const r = utilityForecast(kinds, [line({ label: "PEA", bill_kind_id: "e", ends_on: "2026-04-01" })], "2026-04-01", "2026-05-31");
  assert.deepEqual(amounts(r), [300, 3300]);
  assert.deepEqual(r.typed.map((k) => k.kind_id), ["e"]);
});

test("a line named exactly like the utility, in either language, is not counted twice", () => {
  assert.deepEqual(amounts(utilityForecast(kinds, [line({ label: " electricity " })], "2026-04-01", "2026-04-30")), [300]);
  assert.deepEqual(amounts(utilityForecast(kinds, [line({ label: "ค่าไฟ" })], "2026-04-01", "2026-04-30")), [300]);
});

test("a line for Utilities stands for all of them, and a switched-off line for none", () => {
  assert.deepEqual(amounts(utilityForecast(kinds, [line({ bill_kind_id: "u" })], "2026-04-01", "2026-04-30")), [0]);
  assert.deepEqual(amounts(utilityForecast(kinds, [line({ bill_kind_id: "u", active: false })], "2026-04-01", "2026-04-30")), [3300]);
});
