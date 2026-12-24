import test from "node:test";
import assert from "node:assert/strict";
import { planProcedures, resolveProcedure } from "./lib/bills-procedures.mjs";
import { lineFromRow, PROCEDURE_ALIASES } from "./lib/bills-sheet-load.mjs";
import { visitSql } from "./lib/bills-visits.mjs";

// Every name and figure here is invented.
const types = [{ id: "t-ct", name: "CT Scan" }, { id: "t-x", name: "X-ray" }];
const mk = (lines, entry) => ({ good: [{ line: 2 }], entries: [entry], lines: new Map([[2, lines]]), types, existing: [] });

test("a procedure names a type exactly, case aside; anything else is a fault", () => {
  assert.equal(resolveProcedure("ct scan", types).type.id, "t-ct");
  assert.equal(resolveProcedure("MRI", types).fault, true);
});

test("a marked line makes one procedure on its animal's visit; a repeat is matched, not added", () => {
  const entry = { visit: { resident_id: "r1", day: "2026-02-12" } };
  const p = planProcedures({ ...mk([{ description: "CT Scan", procedure: "CT Scan" }, { description: "Spare", procedure: "CT Scan" }], entry) });
  assert.equal(p.creates, 1);
  assert.equal(p.matched, 1);
  assert.deepEqual(entry.visit.procedures, [{ type_id: "t-ct", description: "CT Scan" }]);
  const again = planProcedures({ ...mk([{ procedure: "CT Scan" }], { visit: { resident_id: "r1", day: "2026-02-12" } }), existing: [{ resident_id: "r1", procedure_type_id: "t-ct", date: "2026-02-12" }] });
  assert.equal(again.creates, 0);
  assert.equal(again.matched, 1);
});

test("no visit, a deceased animal, or an unknown type is left alone or stops the load, never guessed", () => {
  assert.deepEqual(planProcedures(mk([{ procedure: "X-ray" }], {})).leftAlone, { billHasNoVisit: 1 });
  assert.deepEqual(planProcedures({ ...mk([{ procedure: "X-ray" }], { visit: { resident_id: "r1", day: "2026-02-12" } }), deceased: new Map([["r1", "2026-02-11"]]) }).leftAlone, { afterDeath: 1 });
  // on or before the day of death is accepted (0619)
  assert.equal(planProcedures({ ...mk([{ procedure: "X-ray" }], { visit: { resident_id: "r1", day: "2026-02-12" } }), deceased: new Map([["r1", "2026-02-12"]]) }).creates, 1);
  assert.equal(planProcedures({ ...mk([{ procedure: "X-ray" }], { visit: { resident_id: "r1", day: "2026-02-10" } }), deceased: new Map([["r1", "2026-02-12"]]) }).creates, 1);
  assert.deepEqual(planProcedures(mk([{ procedure: "MRI" }], { visit: { resident_id: "r1", day: "2026-02-12" } })).typeFailures, [2]);
});

test("a split bill's line goes to its own animal", () => {
  const entry = { visit: { resident_id: "r1", day: "d" }, moreVisits: [{ resident_id: "r2", day: "d" }], vetSplit: { lineResidents: ["r1", "r2"] } };
  const p = planProcedures(mk([{ procedure: "X-ray" }, { procedure: "CT Scan" }], entry));
  assert.equal(p.creates, 2);
  assert.equal(entry.moreVisits[0].procedures[0].type_id, "t-ct");
});

test("the sheet's own words become the type's name; a word that is no type is a finding", () => {
  const cols = { "line description": 0, "line amount": 1, procedure: 2 };
  const names = new Map(["CT Scan", "X-ray", "Diagnostic Vision Test", "Teeth cleaning", "Euthanasia"].map((n) => [n.toLowerCase(), n]));
  const read = (w) => lineFromRow(["x", "10", w], cols, null, names);
  assert.equal(read("Dental Xray").line.procedure, "X-ray");
  assert.equal(read("Diagnostic Vision").line.procedure, "Diagnostic Vision Test");
  assert.equal(read("euthenasia").line.procedure, "Euthanasia");
  assert.equal(read("ct scan").line.procedure, "CT Scan");
  assert.deepEqual(read("MRI").problems, ["procedureNotAType"]);
  assert.ok(PROCEDURE_ALIASES["teeth clean"]);
});

test("the visit SQL writes procedures only when an entry carries them", () => {
  const sql = visitSql([{ visit: { mode: "create" } }], "u");
  assert.match(sql, /insert into public\.procedures \(resident_id, clinic_visit_id, procedure_type_id, date, notes, created_by\)/);
  assert.match(sql, /t \? 'procedures'/);
});
