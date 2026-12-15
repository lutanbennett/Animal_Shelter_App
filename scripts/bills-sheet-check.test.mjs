import test from "node:test";
import assert from "node:assert/strict";
import { checkBillsSheet, readCostTypeList } from "./lib/bills-sheet-check.mjs";

// Invented bills and figures only.
const H = ["bill", "date", "kind", "bill total", "position", "line description", "line amount", "resident code"];
const kinds = new Set(["Vet appointment", "Medicine"]);
const ok = [
  [2, "2025-01-02", "Vet appointment", 100, 1, "a", 60, "R-0001"],
  [2, "2025-01-02", "Medicine", 100, 2, "b", { formula: true, result: 40 }, ""],
  [3, "2025-01-03", "Medicine", 50, 1, "c", 20, ""],
];

test("a clean sheet reports nothing that would not load, and a summary that tallies", () => {
  const r = checkBillsSheet(H, ok, { kinds, importRows: new Map([[2, 100], [3, 50]]), residents: new Set(["R-0001"]) });
  assert.deepEqual(Object.keys(r.findings), []);
  assert.equal(r.summary.bills, 2);
  assert.equal(r.summary.lines, 3);
  assert.equal(r.summary.totalOfLineAmountsBaht, 120);
  assert.equal(r.summary.billsFullyAccountedFor, 1);
  assert.equal(r.summary.billsPartlySplit_remainderGoesToUnallocated, 1);
  assert.equal(r.summary.leftUnallocatedBaht, 30);
});

test("each fault is found by its sheet row, and never by value", () => {
  const rows = [
    [2, "2025-01-02", "Vet appointmnt", 100, 1, "a ", 70, "r-1"], // unknown kind, trailing space, bad code
    [2, 45000, "Medicine", 100, 2, "b", 40, "R-9999"], // lines exceed, serial date, no such resident
    [7, "x", "Medicine", 10, 1, "c", "12", ""], // no such bill, amount as text
    [3, "x", " Medicine", 50, 1, "d", "ten", ""], // spaces in kind, amount not a number
    [3, "x", "Medicine", 50, 3, "e", { formula: true }, ""], // position gap, formula with no stored value
  ];
  const f = checkBillsSheet(H, rows, { kinds, importRows: new Map([[2, 100], [3, 55]]), residents: new Set(["R-0001"]) }).findings;
  assert.deepEqual(f.kindMatchesNoCostType, [2]);
  assert.deepEqual(f.strayOrDoubleSpacesInDescription, [2]);
  assert.deepEqual(f.residentCodeNotInTheShapeR_0000 ?? f["residentCodeNotInTheShapeR-0000"], [2]);
  assert.deepEqual(f.residentCodeMatchesNoResident, [3]);
  assert.deepEqual(f.linesExceedTheBillTotal, [2, 4]);
  assert.deepEqual(f.dateIsAnExcelSerialNumber, [3]);
  assert.deepEqual(f.billIdMatchesNoBill, [4]);
  assert.deepEqual(f.amountStoredAsText, [4]);
  assert.deepEqual(f.amountNotANumber, [5]);
  assert.deepEqual(f.strayOrDoubleSpacesInKind, [5]);
  assert.deepEqual(f.amountFormulaHasNoStoredValue, [6]);
  assert.deepEqual(f.positionNotRunning1_2_3, [6]);
  assert.deepEqual(f.billTotalDiffersFromTheImportFile, [5]);
});

test("a blank kind is information, a bill total that changes between rows is a fault, and missing columns stop the check", () => {
  const rows = [[2, "d", "", 100, 1, "a", 10, ""], [2, "d", "Medicine", 90, 2, "b", 10, ""]];
  const f = checkBillsSheet(H, rows, { kinds }).findings;
  assert.deepEqual(f.kindBlank_fallsBackToTheBills, [2]);
  assert.deepEqual(f.billTotalDiffersBetweenItsRows, [2]);
  const r = checkBillsSheet(["bill", "kind"], [], {});
  assert.equal(r.cannotCheck, true);
  assert.deepEqual(r.missingColumns, ["position", "line description", "line amount", "bill total"]);
});

test("the cost type list file is read from the block after its Data > line", () => {
  const t = "COST TYPES — x\n\nPaste the block below\n\n  Data > Data Validation > List\n\nFood\nMedicine\n\nOr paste:\n\nFood,Medicine\n";
  assert.deepEqual([...readCostTypeList(t)], ["Food", "Medicine"]);
  assert.throws(() => readCostTypeList("nothing here"), /wrong file/);
});
