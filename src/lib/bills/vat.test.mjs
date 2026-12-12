// The bill screen's VAT arithmetic, which must agree with save_bill() (0527).
import test from "node:test";
import assert from "node:assert/strict";
import { addVatOffer, lineVat, vatReconciles } from "./vat.ts";

test("a price includes VAT, so its VAT is 7/107 of it", () => {
  assert.equal(lineVat(107, true, null), 7);
  assert.equal(lineVat(107, false, null), 0);
  assert.equal(lineVat(107, true, 5), 5);
});
test("the lines may differ from the receipt by 1 baht or 0.5% of its VAT", () => {
  assert.equal(vatReconciles(8, 7), true);
  assert.equal(vatReconciles(8.01, 7), false);
  assert.equal(vatReconciles(1005, 1000), true);
  assert.equal(vatReconciles(1006, 1000), false);
  assert.equal(vatReconciles(50, null), true);
});
test("lines typed net are offered their VAT", () => {
  assert.deepEqual(addVatOffer([{ amount: 100, applies: true }, { amount: 50, applies: false }], 157, 7), [107, 50]);
});
test("lines already gross, or simply short, are not offered anything", () => {
  assert.equal(addVatOffer([{ amount: 157, applies: true }], 157, 10.27), null);
  assert.equal(addVatOffer([{ amount: 20, applies: true }], 157, 7), null);
});
