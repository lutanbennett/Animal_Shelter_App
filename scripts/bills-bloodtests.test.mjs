import test from "node:test";
import assert from "node:assert/strict";
import { planBloodTests, resolveLabMark, DEFAULT_TYPE } from "./lib/bills-bloodtests.mjs";
import { readLinesSidecar } from "./lib/bills-load.mjs";
import { visitSql } from "./lib/bills-visits.mjs";

// Every id, name and description here is invented.
const types = [{ id: "t-cbc", name: DEFAULT_TYPE }, { id: "t-chem", name: "Blood Chemistry Panel" }];
const visit = (rid, day = "2026-05-01") => ({ resident_id: rid, clinic_id: "c", day, mode: "create" });
const bill = (line, v, more) => ({ g: { line }, e: { visit: v, moreVisits: more } });
function run(rows, linesObj, tests = []) {
  const lines = new Map(Object.entries(linesObj).map(([k, v]) => [Number(k), v]));
  const out = planBloodTests({ good: rows.map((r) => r.g), entries: rows.map((r) => r.e), lines, types, tests });
  return { out, rows };
}

test("the mark: yes is the default panel, a name is that panel, anything else is refused", () => {
  assert.equal(resolveLabMark("yes", types).type.id, "t-cbc");
  assert.equal(resolveLabMark("blood chemistry panel", types).type.id, "t-chem");
  assert.ok(resolveLabMark("blood stuff", types).fault);
});
test("the lines file reads the lab column", () => {
  const m = readLinesSidecar("row,position,description,amount,lab\n2,1,x,10,yes\n2,2,y,5,\n", 5);
  assert.equal(m.get(2)[0].lab, "yes");
  assert.equal(m.get(2)[1].lab, undefined);
});
test("nine marked lines make ONE test, naming what was measured", () => {
  const ls = Array.from({ length: 9 }, (_, i) => ({ description: `Lab ${i}`, amount: 10, lab: "yes" }));
  const { out, rows } = run([bill(2, visit("r1"))], { 2: ls });
  assert.equal(out.creates, 1);
  assert.equal(rows[0].e.visit.labTest.description.split("; ").length, 9);
  assert.equal(rows[0].e.visit.labTest.type_id, "t-cbc");
});
test("an unmarked bill makes nothing and is not counted", () => {
  const { out } = run([bill(2, visit("r1"))], { 2: [{ description: "x", amount: 1 }] });
  assert.equal(out.creates, 0);
  assert.equal(out.billsMarked, 0);
});
test("a report got there first (same day or the day before): the same test, nothing added", () => {
  for (const date of ["2026-05-01", "2026-04-30"]) {
    const { out, rows } = run([bill(2, visit("r1"))], { 2: [{ description: "x", lab: "yes" }] }, [{ resident_id: "r1", date }]);
    assert.equal(out.creates, 0);
    assert.equal(out.matched, 1);
    assert.equal(rows[0].e.visit.labTest, undefined);
  }
});
test("another animal's test does not count", () => {
  const { out } = run([bill(2, visit("r1"))], { 2: [{ description: "x", lab: "yes" }] }, [{ resident_id: "r2", date: "2026-05-01" }]);
  assert.equal(out.creates, 1);
});
test("a test 2..7 days off is counted and left alone; further away is no obstacle", () => {
  const near = run([bill(2, visit("r1"))], { 2: [{ lab: "yes" }] }, [{ resident_id: "r1", date: "2026-04-27" }]);
  assert.equal(near.out.near, 1); assert.equal(near.out.creates, 0);
  const far = run([bill(2, visit("r1"))], { 2: [{ lab: "yes" }] }, [{ resident_id: "r1", date: "2026-04-01" }]);
  assert.equal(far.out.creates, 1);
});
test("two bills, same animal, same day: one test", () => {
  const { out } = run([bill(2, visit("r1")), bill(3, visit("r1"))], { 2: [{ lab: "yes" }], 3: [{ lab: "yes" }] });
  assert.equal(out.creates, 1); assert.equal(out.matched, 1);
});
test("a bill with no visit (animal not settled) makes nothing and is counted", () => {
  const { out } = run([bill(2, undefined)], { 2: [{ lab: "yes" }] });
  assert.equal(out.creates, 0);
  assert.deepEqual(out.leftAlone, { billHasNoVisit: 1 });
});
test("a split bill: each marked line goes to its own animal, one test each", () => {
  const e = { visit: visit("r1"), moreVisits: [visit("r2")], vetSplit: { lineResidents: ["r1", "r2", null] } };
  const rows = [{ g: { line: 2 }, e }];
  const out = planBloodTests({ good: [rows[0].g], entries: [e], lines: new Map([[2, [{ lab: "yes" }, { lab: "Blood Chemistry Panel" }, { lab: "yes", amount: -5 }]]]), types, tests: [] });
  assert.equal(out.creates, 2);
  assert.equal(e.visit.labTest.type_id, "t-cbc");
  assert.equal(e.moreVisits[0].labTest.type_id, "t-chem");
  assert.deepEqual(out.leftAlone, { lineNamesNoAnimal: 1 });
});
test("an unknown type name is a failure by row, nothing planned", () => {
  const { out, rows } = run([bill(2, visit("r1"))], { 2: [{ lab: "nonsense" }] });
  assert.deepEqual(out.typeFailures, [2]);
  assert.equal(rows[0].e.visit.labTest, undefined);
});
test("the SQL inserts a test only where the entry carries one, and the insert holds no money column", () => {
  const sql = visitSql([{ visit: visit("r1") }], "u");
  assert.ok(sql.includes("if vis is not null and t ? 'labTest' then"));
  assert.ok(sql.includes("insert into public.blood_tests (resident_id, clinic_visit_id, blood_test_type_id, date, results, created_by)"));
  assert.equal(visitSql([{}], "u"), "");
});
