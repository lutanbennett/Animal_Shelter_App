import test from "node:test";
import assert from "node:assert/strict";
import { readEntry } from "./lib/receipt-text.mjs";

const id = "11111111-2222-3333-4444-555555555555";

test("values are cleaned, and a value left out stays null", () => {
  const { row } = readEntry({ attachment_id: id, phones: ["053-123 456", "053123456", "12"], shop_names: [" Makro   Mae Hia ", ""] });
  assert.deepEqual(row, { attachment_id: id, text: null, phones: ["053123456"], shop_names: ["Makro Mae Hia"] });
});

test("bank slips and salary slips are left out; a labour receipt is not", () => {
  assert.equal(readEntry({ attachment_id: id, type: "bank_slip", text: "x" }).skip, "bank_slip");
  assert.equal(readEntry({ attachment_id: id, text: "สลิปเงินเดือน" }).skip, "salary_slip");
  assert.ok(readEntry({ attachment_id: id, text: "ค่าแรงซ่อมรั้ว" }).row);
});

test("a bad entry is an error, not a write", () => {
  assert.ok(readEntry({ attachment_id: "nope", text: "x" }).error);
  assert.ok(readEntry({ attachment_id: id }).error);
  assert.ok(readEntry({ attachment_id: id, phones: "053" }).error);
});
