import test from "node:test";
import assert from "node:assert/strict";
import { matchVisit, orphanTestsFor } from "./lib/visit-match.mjs";
const v = (clinic_id, day) => ({ clinic_id, day });
test("blood work uses the one visit on the day or the day before", () => {
  assert.equal(matchVisit({ visits: [v("c1", "2026-03-04")], day: "2026-03-05", daysBack: 1 }).status, "one");
});
test("bill arrives second: attaches to a clinic-less on-site visit", () => {
  assert.equal(matchVisit({ visits: [v(null, "2026-03-05")], day: "2026-03-05", clinicId: "c1" }).status, "one");
});
test("an on-site draw and another clinic's appointment are two events: never merged", () => {
  const r = matchVisit({ visits: [v("c2", "2026-03-05")], day: "2026-03-05", clinicId: "c1" });
  assert.equal(r.status, "none");
});
test("several fit: ask", () => assert.equal(matchVisit({ visits: [v(null, "2026-03-05"), v("c1", "2026-03-04")], day: "2026-03-05", daysBack: 1 }).status, "ask"));
test("an invoice dated days later than the draw: ask, do not attach", () => {
  assert.equal(matchVisit({ visits: [v("c1", "2026-03-08")], day: "2026-03-05", clinicId: "c1", daysBack: 1 }).status, "ask");
});
test("beyond seven days: nothing", () => assert.equal(matchVisit({ visits: [v("c1", "2026-03-20")], day: "2026-03-05" }).status, "none"));
test("orphan blood tests: day and day before link, 2-7 days off are only counted", () => {
  const tests = [{ resident_id: "r", date: "2026-03-05" }, { resident_id: "r", date: "2026-03-04" }, { resident_id: "r", date: "2026-03-02" }, { resident_id: "r", date: "2026-03-05", clinic_visit_id: "x" }, { resident_id: "o", date: "2026-03-05" }];
  assert.deepEqual(orphanTestsFor({ tests, residentId: "r", visitDay: "2026-03-05" }), { link: 2, near: 1 });
});
