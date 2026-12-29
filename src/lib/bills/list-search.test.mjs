import { test } from "node:test";
import assert from "node:assert/strict";
import { billMatches, kindWithChildren, likePattern, matchingIds, matchingKindIds } from "./list-search.ts";

const kinds = [
  { id: "u", parent_id: null, label: "Utilities", labels: { label: { th: "ค่าสาธารณูปโภค" } } },
  { id: "e", parent_id: "u", label: "Electricity", labels: null },
  { id: "f", parent_id: null, label: "Fuel", labels: { label: { th: "น้ำมัน" } } },
];

test("a category brings its sub-categories", () => {
  assert.deepEqual(kindWithChildren(kinds, "u"), ["u", "e"]);
  assert.deepEqual(matchingKindIds(kinds, "utilit"), ["u", "e"]);
  assert.deepEqual(matchingKindIds(kinds, "น้ำมัน"), ["f"]);
  assert.deepEqual(matchingKindIds(kinds, "zzz"), []);
});

test("animals match either name, ignoring capitals", () => {
  const rows = [{ id: "1", name: "Panda", thai_name: "แพนด้า" }];
  assert.deepEqual(matchingIds(rows, "pan"), ["1"]);
  assert.deepEqual(matchingIds(rows, "แพน"), ["1"]);
});

test("a bill matches on number, supplier or a line", () => {
  const bill = { id: "b", invoice_number: "INV-0042", supplier_id: "s" };
  assert.ok(billMatches(bill, "inv-00", new Set(), new Set()));
  assert.ok(billMatches(bill, "x", new Set(["s"]), new Set()));
  assert.ok(billMatches(bill, "x", new Set(), new Set(["b"])));
  assert.ok(!billMatches(bill, "x", new Set(), new Set()));
});

test("pattern characters are literal", () => assert.equal(likePattern("50%_a"), "%50\\%\\_a%"));
