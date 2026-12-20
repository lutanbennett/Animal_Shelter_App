// Invented slips only. Run: node --test scripts/lib/slip-parse.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { parseSlipText } from "./slip-parse.mjs";

const bangkok = (amt, extra = "") => `From\nTo\nBangkok Bank\nTransaction successful\n09 Jun 25, 13:19\nAmount\n${amt} THB\nMR SAMPLE SENDER\n111-2-xxx333\nBangkok Bank\nMS. TEST PAYEE\n444-5-xxx666\nKasikornbank\nFee\n0.00 THB\nNote\nfeed for the dogs ${extra}\nBank reference no.\n123456\nTransaction reference\n1234567890123456789012345\nScan to verify`;
const kbank = `Transfer Completed\n9 Jul 25 9:05 AM\nMR SAMPLE S\nKBank\nxxx-X-X1234-x\nTEST SHOP CO LTD\nTransaction ID:\nAmount:\nFee:\n012345678901ABC12345\n1,772.50 Baht\nK+\n0.00 Baht\nNote: vet bill`;

test("bangkok layout", () => {
  const p = parseSlipText(bangkok("2,134.00"), { fileDate: "2025-06-09", today: "2026-12-20" });
  assert.equal(p.amount, "2134.00"); assert.equal(p.payee, "MS. TEST PAYEE"); assert.equal(p.date, "2025-06-09");
  assert.equal(p.reference, "1234567890123456789012345"); assert.equal(p.bankRef, "123456"); assert.equal(p.time, "13:19"); assert.deepEqual(p.flags, []);
  assert.match(p.note, /feed for the dogs/);
});
test("thousands separator read as a decimal point is parsed and flagged", () => {
  const p = parseSlipText(bangkok("1.772.50"), { fileDate: "2025-06-09", today: "2026-12-20" });
  assert.equal(p.amount, "1772.50"); assert.ok(p.flags.some((f) => f.startsWith("amount: odd")));
});
test("kbank layout", () => {
  const p = parseSlipText(kbank, { fileDate: "2025-07-09", today: "2026-12-20" });
  assert.equal(p.amount, "1772.50"); assert.equal(p.payee, "TEST SHOP CO LTD"); assert.equal(p.reference, "012345678901ABC12345");
  assert.equal(p.time, "09:05"); assert.equal(p.note, "vet bill"); assert.deepEqual(p.flags, []);
});
test("date disagreement keeps both and flags", () => {
  const p = parseSlipText(bangkok("10.00"), { fileDate: "2025-07-20", today: "2026-12-20" });
  assert.equal(p.date, "2025-07-20"); assert.equal(p.printedDate, "2025-06-09"); assert.ok(p.flags.some((f) => f.startsWith("date: file name and slip disagree")));
});
test("empty rather than guess", () => {
  const p = parseSlipText("hello\nworld", { today: "2026-12-20" });
  assert.equal(p.amount, ""); assert.equal(p.payee, ""); assert.ok(p.flags.length >= 3);
  assert.ok(parseSlipText("", {}).flags.includes("no text read"));
});
