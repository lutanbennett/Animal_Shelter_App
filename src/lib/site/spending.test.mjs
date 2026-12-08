import { test } from "node:test";
import assert from "node:assert/strict";
import { addMonths, costDraftError, costSpent, totalSpent, formatMoney } from "./spending.ts";

const rate = (amount, startsOn = null, endsOn = null, approximate = false) => ({ amount, startsOn, endsOn, approximate });
const cost = (kind, periodMonths, rates) => ({ id: "x", name: "x", kind, periodMonths, currency: "THB", rates });
const monthly = (...rates) => cost("recurring", 1, rates);

test("a rate that drops from 4,000 to 1,000 totals the early months at the old figure", () => {
  const c = monthly(rate(4000, "2026-09-15", "2027-01-14"), rate(1000, "2027-01-15"));
  assert.equal(costSpent(c, "2027-03-20").amount, 4 * 4000 + 3 * 1000);
  assert.equal(costDraftError(c), null);
});

test("the figures given on 2026-12-08 come to 23,815, and to more a month later", () => {
  const costs = [
    monthly(rate(4000, "2026-09-15", null, true)),
    monthly(rate(115, "2026-12-01", null, true)),
    monthly(rate(100, "2026-10-15", null, true)),
    cost("recurring", 24, [rate(500)]),
    cost("one_off", null, [rate(5000)]),
    cost("one_off", null, [rate(1000)]),
    cost("one_off", null, [rate(5000)]),
    cost("one_off", null, [rate(null)]),
  ];
  assert.deepEqual(totalSpent(costs, "2026-12-08"), [{ currency: "THB", amount: 23815, approximate: true }]);
  assert.equal(totalSpent(costs, "2027-01-08")[0].amount, 23815 + 115 + 100 + 4000 * 1);
});

test("an unknown amount is nothing to show, not zero", () => {
  assert.equal(costSpent(cost("one_off", null, [rate(null)]), "2026-12-08"), null);
});

test("biennial, month ends, and rounding", () => {
  assert.equal(costSpent(cost("recurring", 24, [rate(500, "2025-01-10")]), "2027-01-10").amount, 1000);
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.match(formatMoney(23815, "THB", "en", true), /23,800/);
  assert.match(formatMoney(115, "THB", "en", true), /115/);
});

test("overlapping rates are refused", () => {
  assert.equal(costDraftError(monthly(rate(4000, "2026-09-15"), rate(1000, "2027-01-15"))), "overlap");
});
