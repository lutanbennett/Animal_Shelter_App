import test from "node:test";
import assert from "node:assert/strict";
import { branchLabel, accountSupplierText } from "./locations.ts";

test("branch label with and without a code", () => {
  assert.equal(branchLabel("Mr. D.I.Y.", "Rama 9", "0123"), "Mr. D.I.Y., Rama 9 (0123)");
  assert.equal(branchLabel("Mr. D.I.Y.", "Rama 9", " "), "Mr. D.I.Y., Rama 9");
});
test("account text falls back to the free text", () => {
  assert.equal(accountSupplierText("PEA", null), "PEA");
  assert.equal(accountSupplierText("PEA", { name: "Hang Dong", branch_code: null, supplier: { name: "PEA" } }), "PEA, Hang Dong");
});
