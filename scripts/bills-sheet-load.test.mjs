import test from "node:test";
import assert from "node:assert/strict";
import { convertSheet, lineFromRow, normaliseResidentCode, normaliseUnit, parseBillId } from "./lib/bills-sheet-load.mjs";
import { readLinesSidecar, readSidecar } from "./lib/bills-load.mjs";
import { parseCsv } from "./lib/csv.mjs";
import { planVisits } from "./lib/bills-visits.mjs";
import { readSheetDelivery } from "./lib/bills-deliveries.mjs";

// Every bill, name, code, product and figure here is invented.
const HEAD = ["bill", "whole bill description", "kind", "line description", "line amount", "resident code", "vet appointment", "residet", "product", "qty", "weight", "unit of measure", "blood test", "lab work", "prescription", "notes", "not yet named", "look at?"];
const row = (o) => HEAD.map((h) => o[h] ?? "");
const cols = Object.fromEntries(HEAD.map((h, i) => [h, i]));
const base = {
  header: ["destination", "kind", "place", "account", "amount", "date", "covers_month", "photo_filename", "description"],
  rows: [["general", "Vet", "", "Acme", "300.00", "2026-05-01", "", "p1.jpg", "two receipts"], ["general", "Food", "", "Shop", "50.00", "2026-05-02", "", "", "food"], ["general", "Vet", "", "Acme", "70.00", "2026-05-03", "", "", "third"]],
};
const side = (lines = new Map()) => ({ noName: new Map([[2, "true"], [3, "false"], [4, "false"]]), vat: new Map([[2, "21.00"], [3, ""], [4, ""]]), lines });

test("codes are read in either spelling, units as one", () => {
  assert.equal(normaliseResidentCode("R0064"), "R-0064");
  assert.equal(normaliseResidentCode("r-179"), "R-0179");
  assert.equal(normaliseResidentCode(""), "");
  assert.equal(normaliseResidentCode("Momo"), null);
  assert.deepEqual(["KG", "kg", "Kg"].map(normaliseUnit), ["kg", "kg", "kg"]);
  assert.equal(normaliseUnit("Tablets"), "tablet");
  assert.deepEqual(parseBillId("824.2"), { n: 824, part: 2, id: "824.2" });
  assert.equal(parseBillId("x"), null);
});

test("a line takes its animal, delivery and lab mark from the hand-entered columns; the rest is ignored", () => {
  const { line, problems } = lineFromRow(row({ "line description": "Cat food", "line amount": 120, "residet": "R0064", "vet appointment": "Momo", product: "Dry food", qty: 2, weight: 5, "unit of measure": "KG", "lab work": "CBC", prescription: "x", notes: "n", "look at?": "y" }), cols);
  assert.deepEqual(problems, []);
  assert.deepEqual(line, { description: "Cat food", amount: "120.00", resident_code: "R-0064", animal_name: "Momo", product: "Dry food", qty: "2", weight: "5", unit: "kg", lab: "CBC (Complete Blood Count)" });
});
test("No resident is carried as such; a blood test mark of x means yes", () => {
  const { line } = lineFromRow(row({ "line description": "d", "line amount": 1, "vet appointment": "no resident", "blood test": "x" }), cols);
  assert.equal(line.animal_name, "No resident");
  assert.equal(line.lab, "yes");
});
test("faults are named: bad code, two codes, product with no quantity, quantity with no product, lab that is no type", () => {
  const p = (o, types) => lineFromRow(row({ "line description": "d", "line amount": 1, ...o }), cols, types).problems;
  assert.deepEqual(p({ "resident code": "Momo" }), ["badResidentCode"]);
  assert.deepEqual(p({ "resident code": "R-0001", residet: "R-0002" }), ["twoResidentCodes"]);
  assert.deepEqual(p({ product: "x" }), ["productWithNoQuantity"]);
  assert.deepEqual(p({ qty: 3 }), ["quantityWithNoProduct"]);
  assert.deepEqual(p({ "lab work": "PCR" }, new Set(["cbc"])), ["labNotABloodTestType"]);
  assert.deepEqual(p({ "lab work": "cbc" }, new Set(["cbc"])), []);
});

test("an N.2 row becomes its own bill with its own total, and the original gets its own lines' sum", () => {
  const rows = [
    row({ bill: 2, kind: "Vet", "line description": "a", "line amount": 100 }), row({ bill: 2, kind: "Vet", "line description": "b", "line amount": 50 }),
    row({ bill: "2.2", "whole bill description": "second receipt", kind: "Vet", "line description": "c", "line amount": 150 }),
    row({ bill: 3, "line description": "f", "line amount": 50 }),
  ];
  const { out, counts, findings } = convertSheet({ header: HEAD, rows, base, baseSidecars: side() });
  assert.deepEqual(findings, []);
  assert.equal(out.importRows.length, 4);
  assert.equal(out.importRows[0][4], "150.00");
  assert.equal(out.importRows[3][4], "150.00");
  assert.equal(out.importRows[3][8], "second receipt");
  assert.equal(out.importRows[3][7], "", "the photo belongs to the first receipt");
  assert.equal(out.importRows[1][4], "50.00", "an unsplit bill keeps its amount");
  assert.equal(counts.splitBillsMade, 1);
  const vat = readSidecar(out.vat, "vat_amount", 4);
  assert.equal(vat.get(2), "", "a VAT figure stated for both receipts is not either's");
  assert.equal(readSidecar(out.noName, "no_name_on_receipt", 4).get(5), "true");
  // the sidecars are exactly what the loader's own readers accept, and each part's lines add up to its row
  const lines = readLinesSidecar(out.lines.replace(/^\uFEFF/, ""), 4);
  assert.equal(lines.get(2).length, 2);
  assert.equal(lines.get(5).length, 1);
  assert.equal(lines.get(5)[0].amount, 150);
  assert.equal(lines.get(4), undefined, "bill 4 is not in the sheet and had no lines in the import");
});
test("a bill the sheet does not hold keeps its import lines; one it names that the file lacks is a finding", () => {
  const lines = new Map([[4, [{ description: "old", amount: 70 }]]]);
  const { out, findings } = convertSheet({ header: HEAD, rows: [row({ bill: 3, "line description": "f", "line amount": 50 }), row({ bill: 99, "line description": "z", "line amount": 1 })], base, baseSidecars: side(lines) });
  assert.deepEqual(findings.map((f) => f.why), ["billNotInTheImportFile"]);
  assert.equal(readLinesSidecar(out.lines.replace(/^\uFEFF/, ""), 3).get(4)[0].description, "old");
});
test("held-back bills are left out with their .2 parts, rows move up, and they are counted", () => {
  const rows = [row({ bill: 2, "line description": "a", "line amount": 1 }), row({ bill: "2.2", "line description": "b", "line amount": 2 }), row({ bill: 3, "line description": "f", "line amount": 50 })];
  const { out, counts } = convertSheet({ header: HEAD, rows, base, baseSidecars: side(), holdBack: new Set([2]) });
  assert.equal(counts.heldBack, 1);
  assert.equal(out.importRows.length, 2);
  assert.equal(out.rowMap[0][1], "3");
  assert.equal(readLinesSidecar(out.lines.replace(/^\uFEFF/, ""), 2).get(2)[0].description, "f");
  assert.equal(parseCsv(out.lines.replace(/^\uFEFF/, "")).length, 2);
});

// ---- the loader's reading of those columns ----
const residents = [{ id: "r-mo", name: "Momo", code: "R-0001", diedOn: null }, { id: "r-lu1", name: "Lulu", code: "R-0002", diedOn: null }, { id: "r-lu2", name: "Lulu", code: "R-0003", diedOn: null }];
const bill = (line, ls) => ({
  g: { line, remainder: true, kindId: "k-vet", description: "", note: null },
  e: { p_bill: { supplier_id: "s-clinic", bill_date: "2026-05-01", date_precision: "day" } },
  lines: ls,
});
function visits(ls) {
  const b = bill(2, ls);
  const out = planVisits({ good: [b.g], entries: [b.e], lines: new Map([[2, ls]]), kindKeys: new Map([["k-vet", "vet_appointment"]]), residents, clinics: new Set(["s-clinic"]), visits: [], today: "2026-12-19" });
  return { out, e: b.e };
}
test("a vet-appointment name settles the animal, without looking at the description", () => {
  const { out, e } = visits([{ description: "no name here", amount: 10, animal_name: "Momo" }]);
  assert.equal(out.creates, 1);
  assert.equal(e.visit.resident_id, "r-mo");
});
test("the code wins over a name that disagrees, and the disagreement is counted", () => {
  const { out, e } = visits([{ description: "x", amount: 10, resident_code: "R-0001", animal_name: "Lulu" }]);
  assert.equal(e.visit.resident_id, "r-mo");
  assert.equal(out.codeAndNameDisagree, 1);
});
test("No resident, a name nobody has, and a name two residents share all mean no visit", () => {
  assert.equal(visits([{ description: "x", amount: 10, animal_name: "No resident" }]).out.notBecause.noResident, 1);
  assert.equal(visits([{ description: "x", amount: 10, animal_name: "Zed" }]).out.notBecause.nameMatchesNoResident, 1);
  assert.equal(visits([{ description: "x", amount: 10, animal_name: "Lulu" }]).out.notBecause.nameFitsSeveralResidents, 1);
});
const held = new Map([["dry food", { id: "i1", unit: "kg" }], ["canned", { id: "i2", unit: "can" }], ["worm tablets", { id: "i3", unit: "tablet" }]]);
test("a delivery is read from the product, qty, weight and unit: units converted, count units matched, a mismatch refused", () => {
  assert.equal(readSheetDelivery({ product: "Dry Food", qty: "2", weight: "5", unit: "kg" }, [], held).quantity, 10);
  assert.equal(readSheetDelivery({ product: "dry food", weight: "500", unit: "g" }, [], held).quantity, 0.5);
  assert.equal(readSheetDelivery({ product: "canned", qty: "24", unit: "can" }, [], held).quantity, 24);
  assert.equal(readSheetDelivery({ product: "worm tablets", qty: "6", unit: "tablet" }, [], held).quantity, 6);
  assert.equal(readSheetDelivery({ product: "canned", qty: "2", unit: "kg" }, [], held).reason, "unitMismatch");
  assert.equal(readSheetDelivery({ product: "unknown", qty: "2", unit: "kg" }, [], held).status, "noIngredient");
});

test("N/A is blank, a leftover float is its figure, and No resident in the residet column counts", () => {
  const a = lineFromRow(row({ "line description": "d", "line amount": 99.99999999999999, residet: "N/A" }), cols);
  assert.deepEqual(a.problems, []);
  assert.equal(a.line.amount, "100.00");
  assert.equal(a.line.resident_code, undefined);
  const b = lineFromRow(row({ "line description": "d", "line amount": 5, residet: "No resident" }), cols);
  assert.deepEqual(b.problems, []);
  assert.equal(b.line.animal_name, "No resident");
});

test("a kind differing only in capitals is respelt to the shelter's label; one that is no cost type is a finding", () => {
  const rows = [row({ bill: 3, kind: "lab WORK", "line description": "a", "line amount": 5 }), row({ bill: 3, kind: "Zoo", "line description": "b", "line amount": 5 })];
  const { out, counts, findings } = convertSheet({ header: HEAD, rows, base, baseSidecars: side(), kinds: new Set(["Lab work"]) });
  assert.equal(counts.kindsRespeltToTheShelterLabel, 1);
  assert.deepEqual(findings.map((f) => f.why), ["kindNotACostType"]);
  assert.equal(readLinesSidecar(out.lines.replace(/^\uFEFF/, ""), 3).get(3)[0].kind, "Lab work");
});

test("the sheet's short lab marks are read as the type's full name, and only when the shelter has that type", () => {
  const types = new Set(["cbc (complete blood count)", "upcr"]);
  const one = (lab, t) => lineFromRow(row({ "line description": "d", "line amount": 1, "lab work": lab }), cols, t);
  assert.equal(one("CBC", types).line.lab, "CBC (Complete Blood Count)");
  assert.equal(one("pcr", types).line.lab, "UPCR");
  assert.deepEqual(one("CBC", types).problems, []);
  assert.equal(one("UPCR", types).line.lab, "UPCR");
  assert.deepEqual(one("CBC", new Set(["upcr"])).problems, ["labNotABloodTestType"]);
  assert.deepEqual(one("PCR", new Set(["cbc (complete blood count)"])).problems, ["labNotABloodTestType"]);
  assert.equal(one("CBC", null).line.lab, "CBC (Complete Blood Count)");
});
