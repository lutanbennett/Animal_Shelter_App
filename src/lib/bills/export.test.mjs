import test from "node:test";
import assert from "node:assert/strict";
import { billsCsv } from "./export.ts";

const line = (invoiceNumber) => ({ date: "2026-12-01", datePrecision: "day", parentType: "", type: "Food", source: "Bill", coversMonth: "", bills: 1, amount: 10, notInTotal: null, note: "", invoiceNumber });

test("invoice number is the last column, exactly as stored", () => {
  const rows = billsCsv([line("00123")], { withInvoice: true }).trim().split("\r\n");
  assert.ok(rows[0].endsWith(",Invoice number"));
  assert.ok(rows[1].endsWith(",00123"));
});

test("a bill with no number leaves the cell empty", () => {
  for (const n of [null, undefined]) {
    const rows = billsCsv([line(n)], { withInvoice: true }).trim().split("\r\n");
    assert.ok(rows[1].endsWith(","));
  }
});

test("without the option nothing changes", () => {
  assert.ok(!billsCsv([line("7")]).includes("Invoice"));
});

test("with supplier, slip and receipt links the number is still the last column, and a repeated bill repeats it", () => {
  const rows = billsCsv([line("00123"), line("00123")], { withSupplier: true, withSlip: true, withInvoice: true, links: () => "x" }).trim().split("\r\n");
  assert.ok(rows[0].endsWith(",Receipt links,Invoice number"));
  assert.ok(rows[1].endsWith(",x,00123") && rows[2].endsWith(",x,00123"));
});
