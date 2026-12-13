// The Expenses accordion groups the same lines two ways; neither may lose money or show a child type beside its parent (#expac).
import test from "node:test";
import assert from "node:assert/strict";
import { groupExpenses } from "./expense-groups.ts";

let n = 0;
const line = (month, type, sub, amount, monthOnly = false, billId = `b${n++}`, supplierId = null, supplier = "No supplier named") => ({ month, type, sub, amount, monthOnly, billId, supplierId, supplier, value: null });
const lines = [
  line("2026-01", "Vehicle costs", null, 100),
  line("2026-01", "Vehicle costs", "Fuel", 40),
  line("2026-02", "Food", null, 10),
  line("2026-02", "Food", null, 200, true, "m1"),
  line("2026-02", "Food", null, 100, true, "m1"),
  line("2026-02", "Food", null, 150, true, "m2"),
  line("2026-02", "Food", null, 50, true, "m3"),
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

test("by supplier: grouped by key, ordered by name, no supplier last and never left out", () => {
  const [food] = groupExpenses(
    [line("2026-01", "Food", null, 1), line("2026-01", "Food", null, 2, false, "x", "id-z", "Zed"), line("2026-02", "Food", null, 4, false, "y", "id-a", "Ann"), line("2026-01", "Food", null, 8, false, "z", "id-z", "Zed")],
    ["type", "supplier", "month"],
  );
  assert.deepEqual(food.children.map((s) => [s.label, s.total]), [["Ann", 4], ["Zed", 10], ["No supplier named", 1]]);
  assert.equal(food.total, 15);
});
