import { test } from "node:test";
import assert from "node:assert/strict";
import { groupExpenses, typeTotals } from "./expense-groups.ts";

const line = (path, amount, billId) => ({ month: "2026-01", type: path[0], sub: path.slice(1), supplierId: null, supplier: "", billId, amount, monthOnly: false, value: null });
const lines = [line(["Ops"], 1, "a"), line(["Ops", "Medical"], 2, "b"), line(["Ops", "Medical", "Drugs"], 4, "b"), line(["Food"], 8, "c")];

test("the report subtotals a three-level tree, counting a bill once", () => {
  assert.deepEqual(typeTotals(lines).map((r) => [r.path.join("/"), r.total, r.bills]), [
    ["Food", 8, 1],
    ["Ops", 7, 2],
    ["Ops/Medical", 6, 1],
    ["Ops/Medical/Drugs", 4, 1],
  ]);
});

test("the accordion nests each level under its group", () => {
  const [, ops] = groupExpenses(lines, ["type"]);
  assert.equal(ops.total, 7);
  assert.equal(ops.lines.length, 1);
  assert.equal(ops.subs[0].total, 6);
  assert.equal(ops.subs[0].subs[0].total, 4);
});
