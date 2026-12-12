// The Expenses accordion groups the same lines two ways; neither may lose money or show a child type beside its parent (#expac).
import test from "node:test";
import assert from "node:assert/strict";
import { groupExpenses } from "./expense-groups.ts";

const line = (month, type, sub, amount, monthOnly = false, bills = 1) => ({ month, type, sub, amount, bills, monthOnly, value: null });
const lines = [
  line("2026-01", "Vehicle costs", null, 100),
  line("2026-01", "Vehicle costs", "Fuel", 40),
  line("2026-02", "Food", null, 10),
  line("2026-02", "Food", null, 500, true, 3),
  line("2026-01", "Food", null, 5),
];

test("month first: newest month first, a child type sits inside its parent", () => {
  const months = groupExpenses(lines, ["month", "type"]);
  assert.deepEqual(months.map((m) => [m.key, m.total]), [["2026-02", 510], ["2026-01", 145]]);
  const vehicle = months[1].children.find((t) => t.key === "Vehicle costs");
  assert.deepEqual(months[1].children.map((t) => t.key), ["Food", "Vehicle costs"]);
  assert.equal(vehicle.total, 140);
  assert.deepEqual(vehicle.lines.map((l) => l.amount), [100]);
  assert.deepEqual(vehicle.subs.map((s) => [s.key, s.total]), [["Fuel", 40]]);
});

test("type first: the same money, types by name", () => {
  const types = groupExpenses(lines, ["type", "month"]);
  assert.deepEqual(types.map((t) => [t.key, t.total]), [["Food", 515], ["Vehicle costs", 140]]);
  assert.deepEqual(types[0].children.map((m) => m.key), ["2026-02", "2026-01"]);
});

test("month-only bills are counted and marked on every level above them", () => {
  const [food] = groupExpenses(lines, ["type", "month"]);
  assert.deepEqual([food.monthOnlyBills, food.monthOnlySum], [3, 500]);
  assert.deepEqual([food.children[0].monthOnlyBills, food.children[1].monthOnlyBills], [3, 0]);
});
