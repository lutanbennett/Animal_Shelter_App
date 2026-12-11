import test from "node:test";
import assert from "node:assert/strict";
import { branchLabel, accountSupplierText } from "./locations.ts";

test("branch label with and without a code", () => {
  assert.equal(branchLabel("Mr. D.I.Y.", "Rama 9", "0123"), "Mr. D.I.Y., Rama 9 (0123)");
  assert.equal(branchLabel("Mr. D.I.Y.", "Rama 9", " "), "Mr. D.I.Y., Rama 9");
});
test("the suburb leads the label, and a null suburb reads as before", () => {
  assert.equal(branchLabel("Pet Mart", "Branch 2", "00002", "San Sai"), "Pet Mart — San Sai, Branch 2 (00002)");
  assert.equal(branchLabel("Pet Mart", "San Sai", null, "san sai"), "Pet Mart — san sai");
  assert.equal(branchLabel("Pet Mart", "Rama 9", "0123", null), "Pet Mart, Rama 9 (0123)");
  assert.equal(branchLabel("Pet Mart", "Rama 9", "0123", "  "), "Pet Mart, Rama 9 (0123)");
});
test("account text uses the suburb when the embed has one", () => {
  assert.equal(accountSupplierText("x", { name: "B", branch_code: null, suburb: "Hat Yai", supplier: { name: "Pet Barn" } }), "Pet Barn — Hat Yai, B");
});
test("account text falls back to the free text", () => {
  assert.equal(accountSupplierText("PEA", null), "PEA");
  assert.equal(accountSupplierText("PEA", { name: "Hang Dong", branch_code: null, supplier: { name: "PEA" } }), "PEA, Hang Dong");
});
