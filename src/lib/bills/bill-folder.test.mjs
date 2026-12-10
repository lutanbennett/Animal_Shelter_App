// A bill's photo is filed by the bill's own date, never the upload date (#bldat): day/month -> <yyyy>/<yyyy-mm>, year -> <yyyy>, none -> Undated.
import test from "node:test";
import assert from "node:assert/strict";
import { billFolderPath, billAttachmentDate, postedBillDate, dateColumns } from "./date-precision.ts";

test("a day and a month file under year/yyyy-mm", () => {
  assert.deepEqual(billFolderPath(dateColumns("day", "2024-03-09")), ["2024", "2024-03"]);
  assert.deepEqual(billFolderPath(dateColumns("month", "2024-03")), ["2024", "2024-03"]);
});
test("a year only files under the year, unreadable under Undated", () => {
  assert.deepEqual(billFolderPath(dateColumns("year", "2025")), ["2025"]);
  assert.deepEqual(billFolderPath(dateColumns("none", "")), ["Undated"]);
});
test("only a known day is written on the attachment row", () => {
  assert.equal(billAttachmentDate(dateColumns("day", "2024-03-09")), "2024-03-09");
  assert.equal(billAttachmentDate(dateColumns("month", "2024-03")), null);
  assert.equal(billAttachmentDate(dateColumns("none", "")), null);
});
test("no date posted means today; a bad one is refused", () => {
  assert.equal(postedBillDate(null, null, "2026-12-10").bill_date, "2026-12-10");
  assert.equal(postedBillDate("2024-02-30", "day", "2026-12-10"), null);
  assert.equal(postedBillDate("2024-06", null, "2026-12-10").date_precision, "month");
  assert.equal(postedBillDate("x", "weekly", "2026-12-10"), null);
});
