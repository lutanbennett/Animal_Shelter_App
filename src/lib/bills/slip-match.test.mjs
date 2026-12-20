import test from "node:test";
import assert from "node:assert/strict";
import { parseAmount, matchSlips, payeeSuppliers } from "./slip-match.ts";
import { slipKind } from "./slip-kind.ts";

const bill = (id, date, amount, supplierId = "", hasSlip = false) => ({ id, date, amount, supplierId, hasSlip });
const slip = (id, amount, date, payee = "") => ({ id, amount, date, payee });
const payees = [
  { name: "Big Company Ltd", supplierId: "s1", isProcessor: false },
  { name: "Big Company Ltd", supplierId: "s2", isProcessor: false },
  { name: "Gateway Co", supplierId: null, isProcessor: true },
];

test("amounts are parsed defensively", () => {
  assert.equal(parseAmount("1.772.50"), 1772.5);
  assert.equal(parseAmount("2.134.00"), 2134);
  assert.equal(parseAmount("2,134.00"), 2134);
  assert.equal(parseAmount("1,765.50"), 1765.5);
  assert.equal(parseAmount("฿ 300"), 300);
  assert.equal(parseAmount("1,500"), 1500);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("abc"), null);
});
test("a slip with no amount or no real date gets no suggestion", () => {
  const r = matchSlips([slip("a", "", "2026-01-01"), slip("b", "10", ""), slip("c", "", "")], [bill("x", "2026-01-01", 10)], []);
  assert.deepEqual(r.a, { kind: "needs", missing: "amount" });
  assert.deepEqual(r.b, { kind: "needs", missing: "date" });
  assert.deepEqual(r.c, { kind: "needs", missing: "both" });
});
test("rung 1: amount, day and supplier", () => {
  const r = matchSlips([slip("a", "100", "2026-01-01", "big company ltd")], [bill("x", "2026-01-01", 100, "s1")], payees);
  assert.deepEqual(r.a, { kind: "matched", rung: 1, billId: "x", difference: null });
});
test("rung 2: amount and day only, and the next day is no match", () => {
  const r = matchSlips([slip("a", "100", "2026-01-01"), slip("b", "100", "2026-01-02")], [bill("x", "2026-01-01", 100)], []);
  assert.equal(r.a.rung, 2);
  assert.deepEqual(r.b, { kind: "none" });
});
test("rung 3: supplier and day with a different amount is flagged with the difference", () => {
  const r = matchSlips([slip("a", "90", "2026-01-01", "Big Company Ltd")], [bill("x", "2026-01-01", 100, "s2")], payees);
  assert.deepEqual(r.a, { kind: "matched", rung: 3, billId: "x", difference: -10 });
});
test("two slips for one bill: the one that matches on supplier takes it, the other is left with nothing", () => {
  const bills = [bill("x", "2026-01-01", 100, "s1"), bill("y", "2026-01-01", 100, "")];
  const r = matchSlips([slip("a", "100", "2026-01-01"), slip("b", "100", "2026-01-01", "Big Company Ltd")], bills, payees);
  assert.equal(r.b.rung, 1);
  assert.equal(r.b.billId, "x");
  assert.deepEqual(r.a, { kind: "matched", rung: 2, billId: "y", difference: null });
});
test("two slips competing for one bill, neither with a supplier, are both flagged", () => {
  const r = matchSlips([slip("a", "100", "2026-01-01"), slip("b", "100", "2026-01-01")], [bill("x", "2026-01-01", 100)], []);
  assert.deepEqual(r.a, { kind: "flagged", rung: 2, billIds: ["x"], slipIds: ["b"] });
  assert.deepEqual(r.b, { kind: "flagged", rung: 2, billIds: ["x"], slipIds: ["a"] });
});
test("three slips competing for one bill each name the other two; a slip on another day names none", () => {
  const r = matchSlips([slip("a", "100", "2026-01-01"), slip("b", "100", "2026-01-01"), slip("c", "100", "2026-01-01"), slip("d", "100", "2026-01-02")], [bill("x", "2026-01-01", 100), bill("z", "2026-01-02", 100)], []);
  assert.deepEqual(r.a.slipIds.sort(), ["b", "c"]);
  assert.deepEqual(r.b.slipIds.sort(), ["a", "c"]);
  assert.deepEqual(r.c.slipIds.sort(), ["a", "b"]);
  assert.equal(r.d.kind, "matched");
});
test("one slip with two equal bills has no competing slip", () => {
  const r = matchSlips([slip("a", "100", "2026-01-01")], [bill("x", "2026-01-01", 100), bill("y", "2026-01-01", 100)], []);
  assert.deepEqual(r.a.slipIds, []);
});
test("one slip, two equal bills: flagged, never guessed", () => {
  const r = matchSlips([slip("a", "100", "2026-01-01")], [bill("x", "2026-01-01", 100), bill("y", "2026-01-01", 100)], []);
  assert.deepEqual(r.a.billIds.sort(), ["x", "y"]);
  assert.equal(r.a.kind, "flagged");
});
test("a name may point at several suppliers; a processor points at none", () => {
  assert.equal(payeeSuppliers("BIG company ltd ", payees).suppliers.size, 2);
  const g = payeeSuppliers("Gateway Co", payees);
  assert.equal(g.suppliers.size, 0);
  assert.equal(g.processor, true);
});
test("slips that should not become bills are recognised, in English and Thai", () => {
  assert.equal(slipKind("", "monthly staff salary"), "wages");
  assert.equal(slipKind("", "เงินเดือนพนักงาน"), "wages");
  assert.equal(slipKind("", "me"), "personal");
  assert.equal(slipKind("", "ส่วนตัว"), "personal");
  assert.equal(slipKind("", "reimburse, 8 transactions"), "lump");
  assert.equal(slipKind("", "เบิกคืน"), "lump");
  assert.equal(slipKind("Gateway Co", "weekly order", true), "gateway");
  assert.equal(slipKind("Some Shop", "weekly order"), null);
});
