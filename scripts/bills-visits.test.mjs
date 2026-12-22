import test from "node:test";
import assert from "node:assert/strict";
import { matchResident, codeOnRow, planVisits, visitSql, visitDays } from "./lib/bills-visits.mjs";
import { readLinesSidecar } from "./lib/bills-load.mjs";

// Every name, code and id here is invented.
const residents = [
  { id: "r-mo", name: "Momo", code: "R-0001", diedOn: null },
  { id: "r-lu1", name: "Lulu", code: "R-0002", diedOn: null },
  { id: "r-lu2", name: "Lulu", code: "R-0003", diedOn: null },
  { id: "r-gone", name: "Gizmo", code: "R-0004", diedOn: "2026-03-10" },
  { id: "r-lb", name: "Lucky Boy", code: "R-0005", diedOn: null },
  { id: "r-l", name: "Lucky", code: "R-0006", diedOn: null },
];
test("one name, one resident", () => assert.equal(matchResident("Spay for Momo, 2 nights", residents).resident.id, "r-mo"));
test("two residents with the name", () => assert.equal(matchResident("Lulu checkup", residents).status, "several"));
test("nobody", () => assert.equal(matchResident("checkup for Zed", residents).status, "none"));
test("a name must be a whole word", () => assert.equal(matchResident("Momofuku", residents).status, "none"));
test("two animals need splitting first", () => assert.equal(matchResident("Momo and Gizmo", residents).status, "manyAnimals"));
test("a name inside a longer matching name is the longer one's", () => assert.equal(matchResident("Lucky Boy vaccine", residents).resident.id, "r-lb"));
test("a code on the row, and two different ones", () => {
  assert.deepEqual(codeOnRow([{ resident_code: "R-1" }, {}]), { code: "R-1" });
  assert.deepEqual(codeOnRow([{ resident_code: "R-1" }, { resident_code: "R-2" }]), { conflict: true });
  assert.deepEqual(codeOnRow([{}]), {});
});
test("the lines sidecar reads resident_code", () => {
  const m = readLinesSidecar("row,position,description,amount,resident_code\n2,1,x,10,R-0001\n", 5);
  assert.equal(m.get(2)[0].resident_code, "R-0001");
});

const kindKeys = new Map([["k-vet", "vet_appointment"]]);
const mk = (line, description, over = {}, bill = {}) => ({
  g: { line, remainder: true, kindId: "k-vet", description, note: null, ...over },
  e: { p_bill: { supplier_id: "s-clinic", bill_date: "2026-05-01", date_precision: "day", ...bill } },
});
function run(rows, o = {}) {
  const good = rows.map((r) => r.g);
  const entries = rows.map((r) => r.e);
  const out = planVisits({ good, entries, lines: o.lines ?? new Map(), kindKeys, residents, clinics: o.clinics ?? new Set(["s-clinic"]), visits: o.visits ?? [], today: "2026-12-19" });
  return { out, entries };
}
test("a clear receipt makes a visit", () => {
  const { out, entries } = run([mk(2, "Momo vaccine")]);
  assert.equal(out.creates, 1);
  assert.deepEqual(entries[0].visit, { resident_id: "r-mo", clinic_id: "s-clinic", day: "2026-05-01", mode: "create" });
});
test("each doubt means no visit, counted by reason", () => {
  const { out } = run([
    mk(2, "Lulu vaccine"), mk(3, "nothing named"), mk(4, "Gizmo check", {}, { bill_date: "2026-04-01" }), mk(5, "Gizmo check", {}, { bill_date: "2026-03-01" }),
    mk(6, "Momo", {}, { date_precision: "month" }), mk(7, "Momo", {}, { supplier_id: "s-shop" }), mk(8, "Momo and Gizmo"), mk(9, "Momo", {}, { bill_date: "2027-01-01" }),
  ]);
  assert.equal(out.creates, 1); // the Gizmo bill dated before the death (0603)
  assert.deepEqual(out.notBecause, { nameFitsSeveralResidents: 1, noAnimalNamed: 1, afterDeath: 1, dateNotADay: 1, supplierNotAClinic: 1, moreThanOneAnimal: 1, dateInTheFuture: 1 });
});
test("a visit on the day of death is made, one the day after is not (0603)", () => {
  const { out } = run([mk(2, "Gizmo check", {}, { bill_date: "2026-03-10" }), mk(3, "Gizmo check", {}, { bill_date: "2026-03-11" })]);
  assert.equal(out.creates, 1);
  assert.deepEqual(out.notBecause, { afterDeath: 1 });
});
test("a deposit never makes a visit", () => {
  const { out } = run([mk(2, "Momo")], { lines: new Map([[2, [{ kind: "Deposit", amount: 5 }]]]) });
  assert.deepEqual(out.notBecause, { deposit: 1 });
});
test("a visit already there is attached to, never duplicated; another clinic's is left alone", () => {
  const same = run([mk(2, "Momo")], { visits: [{ resident_id: "r-mo", clinic_id: null, day: "2026-05-01" }] });
  assert.deepEqual([same.out.creates, same.out.attaches, same.entries[0].visit.mode], [0, 1, "attach"]);
  const other = run([mk(2, "Momo")], { visits: [{ resident_id: "r-mo", clinic_id: "s-other", day: "2026-05-01" }] });
  assert.deepEqual(other.out.notBecause, { visitThatDayAtAnotherClinic: 1 });
  const two = run([mk(2, "Momo")], { visits: [{ resident_id: "r-mo", clinic_id: null, day: "2026-05-01" }, { resident_id: "r-mo", clinic_id: null, day: "2026-05-01" }] });
  assert.deepEqual(two.out.notBecause, { severalVisitsThatDay: 1 });
});
test("two receipts for one animal and day in one load: the second attaches to the first's visit", () => {
  const { out, entries } = run([mk(2, "Momo"), mk(3, "Momo")]);
  assert.deepEqual([out.creates, out.attaches, entries[1].visit.mode], [1, 1, "attach"]);
});
test("a code wins over a name; a code matching nobody is reported by row", () => {
  const withCode = run([mk(2, "Lulu")], { lines: new Map([[2, [{ resident_code: "R-0001" }]]]) });
  assert.equal(withCode.entries[0].visit.resident_id, "r-mo");
  const bad = run([mk(2, "Momo"), mk(7, "x")], { lines: new Map([[7, [{ resident_code: "R-9999" }]]]) });
  assert.deepEqual(bad.out.codeFailures, [7]);
});
test("only Vet appointment remainder rows are considered", () => {
  const { out } = run([mk(2, "Momo", { remainder: false }), mk(3, "Momo", { kindId: "k-food" })]);
  assert.equal(out.considered, 0);
});
test("sql is empty without a visit, and quotes none of the file's text", () => {
  assert.equal(visitSql([{}], "u"), "");
  assert.match(visitSql([{ visit: {} }], "00000000-0000-0000-0000-000000000000"), /11:00'\)::timestamp at time zone 'Asia\/Bangkok'/);
  assert.match(visitSql([{ visit: {} }], "00000000-0000-0000-0000-000000000000", "America\/Los_Angeles"), /at time zone 'America\/Los_Angeles'/);
  assert.deepEqual(visitDays([{ resident_id: "r", clinic_id: null, appointment_date: "2026-05-01T04:00:00Z" }]), [{ resident_id: "r", clinic_id: null, day: "2026-05-01" }]);
});

// --vet-lines (#blimp t38)
test("vet-lines: a settled animal's bill is split, each line naming it; a minus line names nobody", () => {
  const lines = new Map([[2, [{ description: "a", amount: 40 }, { description: "b", amount: -5, kind: "Discount" }]]]);
  const { entries, out } = runSplit([mk(2, "Momo")], { lines });
  assert.deepEqual(entries[0].vetSplit.lineResidents, ["r-mo", null]);
  assert.deepEqual([out.splitBills, out.splitLines, entries[0].restToAnimal], [1, 2, true]);
});
test("vet-lines: an unsettled animal stays at one line, counted by reason", () => {
  const lines = new Map([[2, [{ description: "a", amount: 40 }]]]);
  const { entries, out } = runSplit([mk(2, "nobody named")], { lines });
  assert.equal(entries[0].vetSplit, undefined);
  assert.deepEqual(out.splitStays, { noAnimalNamed: 1 });
});
test("vet-lines: a code on every treatment line sends each to its own animal, when the lines are the whole bill", () => {
  const ok = new Map([[2, [{ description: "a", amount: 60, resident_code: "R-0001" }, { description: "b", amount: 40, resident_code: "R-0002" }]]]);
  const { entries, out } = runSplit([mk(2, "x", { amount: 100 })], { lines: ok });
  assert.deepEqual(entries[0].vetSplit.lineResidents, ["r-mo", "r-lu1"]);
  assert.equal(entries[0].moreVisits.length, 1);
  assert.equal(out.creates, 2);
  const short = new Map([[2, [{ description: "a", amount: 30, resident_code: "R-0001" }, { description: "b", amount: 40, resident_code: "R-0002" }]]]);
  assert.deepEqual(runSplit([mk(2, "x", { amount: 100 })], { lines: short }).out.splitStays, { severalAnimalsWithARemainder: 1 });
  const partial = new Map([[2, [{ description: "a", amount: 60, resident_code: "R-0001" }, { description: "b", amount: 40 }, { description: "c", amount: 0, resident_code: "R-0002" }]]]);
  assert.deepEqual(runSplit([mk(2, "x", { amount: 100 })], { lines: partial }).out.splitStays, { moreThanOneAnimal: 1 });
});
test("vet-lines: without the flag nothing is marked for splitting", () => {
  const { entries } = run([mk(2, "Momo")], { lines: new Map([[2, [{ description: "a", amount: 40 }]]]) });
  assert.equal(entries[0].vetSplit, undefined);
});
function runSplit(rows, o) {
  const good = rows.map((r) => r.g), entries = rows.map((r) => r.e);
  const out = planVisits({ good, entries, lines: o.lines, kindKeys, residents, clinics: new Set(["s-clinic"]), visits: [], today: "2026-12-19", splitLines: true });
  return { out, entries };
}

test("blood work first: a bill's visit counts the visit-less blood tests it will link, and the ones 2-7 days off it leaves", () => {
  const sql = visitSql([{ visit: { mode: "create", resident_id: "r-mo", clinic_id: "c", day: "2026-03-05" } }], "u");
  assert.match(sql, /update public\.blood_tests set clinic_visit_id = vis/);
});
