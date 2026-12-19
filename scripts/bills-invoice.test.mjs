import test from "node:test";
import assert from "node:assert/strict";
import { invoiceNumber } from "./lib/bills-invoice.mjs";

// Every description here is invented.
test("a plainly labelled number is read, in each spelling", () => {
  for (const [d, n] of [["Receipt No. 123456", "123456"], ["rice; Receipt no: AB-2201/7", "AB-2201/7"], ["Invoice No 00873 paid cash", "00873"], ["Tax invoice # T5521", "T5521"], ["Inv. No. 7781-2", "7781-2"], ["Receipt Number 4410", "4410"], ["ใบเสร็จรับเงิน เลขที่ 6601234", "6601234"], ["เลขที่ใบเสร็จ R-889", "R-889"]]) {
    assert.deepEqual(invoiceNumber(d), { number: n, status: "read" }, d);
  }
});
test("never a guess: dates, amounts, phones, years, page and item numbers, words and bare digits are not read", () => {
  for (const d of ["Receipt No. 12/03/2026", "Receipt No. 12.50", "Receipt No. 0812345678", "Receipt No. 2569", "Invoice No. 2002", "Receipt No. 2, Blackie: food", "Receipt No. n/a", "Invoice no. pending", "page 3 of 4 123456", "paid 4410 baht", "เลขที่ 123/4 หมู่ 5"]) {
    assert.deepEqual(invoiceNumber(d), { number: "", status: "none" }, d);
  }
});
test("two different numbers is ambiguous and blank; the same number twice is one", () => {
  assert.deepEqual(invoiceNumber("Receipt No. 1001; Invoice No. 3303"), { number: "", status: "ambiguous" });
  assert.deepEqual(invoiceNumber("Receipt No. 1001 (Receipt No. 1001)"), { number: "1001", status: "read" });
  assert.deepEqual(invoiceNumber(""), { number: "", status: "none" });
});
