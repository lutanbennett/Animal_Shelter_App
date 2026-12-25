import test from "node:test";
import assert from "node:assert/strict";
const { planAlreadyThere } = await import("./lib/bills-already-there.mjs");
// Every name and figure here is invented.
const entry = (animal, over = {}) => ({ p_bill: { supplier_id: "s1", bill_date: "2025-01-02", date_precision: "day", amount: 2100, ...over }, p_lines: animal ? [{ resident_id: animal }] : [] });
const there = (animals, over = {}) => ({ supplier_id: "s1", bill_date: "2025-01-02", amount: "2100.00", animals, ...over });
test("an exact double (same supplier, day, amount and animal) is skipped as already there", () => {
  const r = planAlreadyThere([entry("dogA")], [there(["dogA"])]);
  assert.deepEqual(r, { alreadyThere: [0], questions: [] });
});
test("three dogs at 2,100 each on one day: a genuine pair is a question, never a skip", () => {
  const r = planAlreadyThere([entry("dogA"), entry("dogB"), entry("dogC")], [there(["dogA"])]);
  assert.deepEqual(r, { alreadyThere: [0], questions: [1, 2] });
  assert.deepEqual(planAlreadyThere([entry("dogB")], [there(["dogA"])]), { alreadyThere: [], questions: [0] });
});
test("no animal on either side is a question, not proof", () => {
  assert.deepEqual(planAlreadyThere([entry(null)], [there([])]), { alreadyThere: [], questions: [0] });
  assert.deepEqual(planAlreadyThere([entry(null)], [there(["dogA"])]), { alreadyThere: [], questions: [0] });
});
test("a different supplier, day or amount matches nothing", () => {
  assert.deepEqual(planAlreadyThere([entry("dogA", { amount: 2101 }), entry("dogA", { supplier_id: "s2" }), entry("dogA", { bill_date: "2025-01-03" })], [there(["dogA"])]), { alreadyThere: [], questions: [] });
});
