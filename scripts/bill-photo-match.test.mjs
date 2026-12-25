import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, dateKey, matchedPhotos, importRowsBySheetBill, resolvePhoto, indexBills } from "./lib/bill-photo-match.mjs";

test("dates the importer writes", () => {
  assert.deepEqual(dateKey("2024-09-07"), { precision: "day", value: "2024-09-07" });
  assert.deepEqual(dateKey("9/2024"), { precision: "month", value: "2024-09-01" });
  assert.deepEqual(dateKey("2024"), { precision: "year", value: "2024-01-01" });
  assert.equal(dateKey("not legible"), null);
});
test("only the Matched folder, quoted cells survive", () => {
  const csv = '\uFEFF"photo","folder","bill no"\r\n"a.jpg","Matched - x","5"\r\n"b.jpg","Pending","6"\r\n';
  assert.deepEqual(matchedPhotos(csv), [{ photo: "a.jpg", billNo: "5" }]);
  assert.deepEqual(parseCsv('a,"b,""c"""\n')[0], ["a", 'b,"c"']);
});
test("a split page reaches every bill; ties and missing are reported, never guessed", () => {
  const rows = importRowsBySheetBill("import row,sheet bill\r\n2,5\r\n3,5.2\r\n4,6\r\n5,7\r\n");
  const importRows = [{ date: "h" }, { date: "2024-01-02", amount: "10.00" }, { date: "2024-01-02", amount: "5" }, { date: "2024-01-03", amount: "1" }, { date: "2024-01-04", amount: "2" }, { date: "2024-01-05", amount: "9" }];
  const ix = indexBills([
    { id: "A", precision: "day", bill_date: "2024-01-02", amount: 10 },
    { id: "B", precision: "day", bill_date: "2024-01-02", amount: 5 },
    { id: "C", precision: "day", bill_date: "2024-01-03", amount: 1 },
    { id: "D", precision: "day", bill_date: "2024-01-03", amount: 1 },
  ]);
  assert.deepEqual(resolvePhoto("5", rows, importRows, ix).map((r) => r.bill), ["A", "B"]);
  assert.equal(resolvePhoto("6", rows, importRows, ix)[0].reason, "ambiguous");
  assert.equal(resolvePhoto("7", rows, importRows, ix)[0].reason, "noBill");
  assert.equal(resolvePhoto("99", rows, importRows, ix)[0].reason, "noRow");
});
