import assert from "node:assert/strict";
import { test } from "node:test";
import { score, scoreField } from "./score.mjs";

test("refusing is not being wrong", () => {
  assert.equal(scoreField("invoice_number", null, "IV-1"), "refused");
  assert.equal(scoreField("invoice_number", "", "IV-1"), "refused");
  assert.equal(scoreField("invoice_number", null, null), "right");
  assert.equal(scoreField("invoice_number", "C-4471", null), "wrong-silent");
});

test("a wrong value the writing script would refuse is counted apart", () => {
  assert.equal(scoreField("resident", "Zorbu", "Zorbo"), "wrong-caught");
  assert.equal(scoreField("resident", "Zorba", "Zorbo"), "wrong-silent");
  assert.equal(scoreField("date", "2569-11-22", "2026-11-22"), "wrong-caught");
  assert.equal(scoreField("date", "2026-11-23", "2026-11-22"), "wrong-silent");
});

test("numbers, names and panel sets are compared by meaning", () => {
  assert.equal(scoreField("total", "7,258.05", 7258.05), "right");
  assert.equal(scoreField("supplier", "ร้านสมมติ (Mock Vet Supplies)", "Mock Vet Supplies"), "right");
  assert.equal(scoreField("panels", ["Blood Chemistry", "cbc"], ["CBC", "Blood Chemistry"]), "right");
  assert.deepEqual(score(null, { total: 5 }), { total: "refused" });
});
