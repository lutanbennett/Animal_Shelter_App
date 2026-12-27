import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, dateKey, matchedPhotos, importRowsBySheetBill, importLines, resolvePhoto, indexBills, sheetDateKey, directPhotos, resolveDirect, unmatchedCsv } from "./lib/bill-photo-match.mjs";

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

test("direct mode: a Pending photo is placed by its own date and amount, never guessed", () => {
  assert.deepEqual(sheetDateKey("07/09/2024"), { precision: "day", value: "2024-09-07" });
  assert.deepEqual(sheetDateKey("9/2024"), { precision: "month", value: "2024-09-01" });
  assert.equal(sheetDateKey("24 Nov"), null);
  const csv = '"photo","folder","bill no","bill date","bill amount","bill status","shop","why"\r\n"a.jpg","Pending","1","07/09/2024","288.9","electricity or water","S","date and amount"\r\n"b.jpg","Matched - x","2","","","","",""\r\n"c.jpg","Pending","3","24 Nov","50","held back","S","rice"\r\n';
  const ph = directPhotos(csv);
  assert.deepEqual(ph.map((p) => p.photo), ["a.jpg", "c.jpg"]);
  const ix = indexBills([
    { id: "A", precision: "day", bill_date: "2024-09-07", amount: 288.9 },
    { id: "B", precision: "day", bill_date: "2024-09-08", amount: 5 },
    { id: "C", precision: "day", bill_date: "2024-09-08", amount: 5 },
  ]);
  assert.deepEqual(resolveDirect(ph[0], ix), [{ bill: "A" }]);
  assert.equal(resolveDirect(ph[1], ix)[0].reason, "noBill");
  assert.deepEqual(resolveDirect({ date: "08/09/2024", amount: "5" }, ix), [{ reason: "ambiguous", candidates: 2 }]);
  assert.deepEqual(resolveDirect({ date: "01/01/2024", amount: "1" }, ix), [{ reason: "noBill", candidates: 0 }]);
});
test("the unmatched list names each photo with a reason a person can check", () => {
  const t = unmatchedCsv([{ photo: "a.jpg", folder: "Pending", date: "08/09/2024", amount: "5", reason: "ambiguous", candidates: 2, shop: 'S "x"' }]);
  assert.match(t, /several bills fit/);
  assert.match(t, /"S ""x"""/);
});

test("read from real file text, a photo lands on its own bill and not the next one down (2026-12-25: 756 receipts one bill off)", () => {
  const rows = importRowsBySheetBill("\uFEFFimport row,sheet bill\r\n2,2\r\n3,4\r\n4,5\r\n");
  const lines = importLines("\uFEFFdestination,amount,date\r\ngeneral,10.00,2024-01-02\r\ngeneral,20.00,2024-01-03\r\ngeneral,30.00,2024-01-04\r\n");
  const ix = indexBills([
    { id: "first", precision: "day", bill_date: "2024-01-02", amount: 10 },
    { id: "second", precision: "day", bill_date: "2024-01-03", amount: 20 },
    { id: "third", precision: "day", bill_date: "2024-01-04", amount: 30 },
  ]);
  assert.deepEqual(["2", "4", "5"].map((n) => resolvePhoto(n, rows, lines, ix)[0].bill), ["first", "second", "third"]);
});
