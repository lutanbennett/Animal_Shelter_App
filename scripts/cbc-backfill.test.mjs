import { test } from "node:test";
import assert from "node:assert/strict";
import { checkEntry, printedIn, spread } from "./lib/cbc-backfill.mjs";

const record = { resident: "Test (R-0000)", date: "2026-01-01", results: "WBC 12,500 HCT 37.2", files: [], text: null };

test("a printed number is matched whole", () => {
  assert.ok(printedIn("7.2", "WBC 7.2."));
  assert.ok(!printedIn("7.2", "WBC 17.25"));
  assert.ok(printedIn("12500", record.results));
});

test("typed values must be in the results box; a blank one is left off", () => {
  const ok = checkEntry({ testId: "a", source: "typed", values: [{ name: "HCT", value: "37.2" }, { name: "RDW", value: "" }] }, record);
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.rows.length, 1);
  const bad = checkEntry({ testId: "a", source: "typed", values: [{ name: "HCT", value: "99" }] }, record);
  assert.match(bad.problems.join(), /not in the results box/);
});

test("a report read needs a file, and a test that is not waiting is refused", () => {
  assert.match(checkEntry({ testId: "a", source: "report", values: [{ name: "HCT", value: "1" }] }, record).problems.join(), /no report/);
  assert.match(checkEntry({ testId: "gone" }, undefined).problems.join(), /not a CBC test/);
});

test("the sample is spread over the list", () => {
  assert.deepEqual(spread([0, 1, 2, 3, 4, 5], 3), [0, 2, 4]);
});

test("NOVEL and Veterinary Diagnostic Center names land on the standard chart lines", async () => {
  const { analyteKey } = await import("../src/lib/blood-values/analytes.ts");
  const names = ["WBCs count", "RBCs", "Neu#_seg", "Neu#band", "Platelets (manual)"];
  assert.deepEqual(names.map(analyteKey), ["wbc", "rbc", "neutrophils", "band_neutrophils", "platelets"]);
});
