// Invented ids only. Run: node --test scripts/lib/slip-ref.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSlipRef } from "../../src/lib/bills/slip-ref.ts";
import { parseSlipText, fixKbankId } from "./slip-parse.mjs";

const kbank = (id) => `Transfer Completed\n9 Jul 25 9:05 AM\nMR SAMPLE S\nKBank\nxxx-X-X1234-x\nTEST SHOP CO LTD\nTransaction ID:\nAmount:\nFee:\n${id}\n1,772.50 Baht\nK+\n0.00 Baht\nNote: vet bill`;

test("the typed form agrees with the repair the slip reader applies, for Kbank", () => {
  for (const id of ["012345678901ABC12345", "O12345678901abc1234O", "0I2345678901abc1234l"]) {
    assert.equal(normalizeSlipRef(id), fixKbankId(id).toUpperCase());
  }
  const read = parseSlipText(kbank("012345678901ABC12345"), { fileDate: "2025-07-09", today: "2026-12-20" }).reference;
  assert.equal(normalizeSlipRef(read), read);
});
test("Bangkok ids: spaces and case only", () => {
  assert.equal(normalizeSlipRef(" 1234 5678-9012 3456 7890 12abc "), "1234567890123456789012ABC");
});
test("blank is no reference", () => { assert.equal(normalizeSlipRef("  - "), null); assert.equal(normalizeSlipRef(null), null); });
test("the SQL function's own examples", () => {
  assert.equal(normalizeSlipRef(" 0153 3460 1234 abc12-3 "), "015334601234ABC123");
  assert.equal(normalizeSlipRef("O15334601234abcO2l5"), "015334601234ABC0215");
});
