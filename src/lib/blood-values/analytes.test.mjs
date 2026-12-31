import assert from "node:assert/strict";
import { test } from "node:test";
import { STANDARD_ANALYTES, analyteKey, chartAnalyte, toRow, toRows } from "./analytes.ts";

test("the 15 agreed values, whatever the lab calls them", () => {
  assert.equal(STANDARD_ANALYTES.length, 15);
  for (const [printed, key] of [["HCT", "haematocrit"], ["PCV", "haematocrit"], ["NEU %", "neutrophils"], ["Neutrophil (abs)", "neutrophils"],
    ["WBC count", "wbc"], ["Hemoglobin", "haemoglobin"], ["PLT", "platelets"], ["RDW-CV", "rdw"]]) {
    assert.equal(analyteKey(printed), key, printed);
  }
});

test("every other line keeps a name of its own", () => {
  assert.equal(analyteKey("RDW-SD"), "rdw_sd");
  assert.equal(analyteKey("MPV"), "mpv");
  assert.equal(analyteKey("PDW %"), "pdw_pct");
  assert.match(analyteKey("เกล็ดเลือด"), /^x_[0-9a-f]+$/);
});

test("a printed value and range are copied, never guessed", () => {
  assert.deepEqual(toRow({ name: "PLT", value: "12,500", unit: "10^3/uL", range: "(200 - 500)" }), {
    analyte: "platelets", printed_name: "PLT", value: "12500", qualifier: null, value_text: null,
    unit: "10^3/uL", range_low: "200", range_high: "500", range_text: null,
  });
  const limit = toRow({ name: "Bands", value: "< 0.1", range: "<0.3" });
  assert.deepEqual([limit.value, limit.qualifier, limit.range_low, limit.range_text], ["0.1", "<", null, "<0.3"]);
  assert.deepEqual([toRow({ name: "Heartworm", value: "negative" }).value_text, toRow({ name: "MCH", value: "12,5" }).value_text], ["negative", "12,5"]);
  const blank = toRow({ name: "RDW", value: "" });
  assert.deepEqual([blank.value, blank.value_text, blank.unit, blank.range_text], [null, null, null, null]);
});

test("no line is dropped when two land on one name and unit", () => {
  const { rows, problems } = toRows([
    { name: "NEU", value: "70", unit: "%" }, { name: "NEU", value: "7.1", unit: "10^3/uL" },
    { name: "HCT", value: "37", unit: "%" }, { name: "PCV", value: "38", unit: "%" },
  ]);
  assert.deepEqual(problems, []);
  assert.deepEqual(rows.map((r) => r.analyte), ["neutrophils", "neutrophils", "haematocrit", "pcv"]);
  assert.equal(toRows([{ name: "MPV", value: "9" }, { name: "MPV", value: "9" }]).problems.length, 1);
  assert.equal(toRows([{ value: "9" }]).problems.length, 1);
});

test("the chemistry panel, whatever the sheet calls it", () => {
  for (const [printed, key] of [["ALT (SGPT)", "alt"], ["AST (SGOT)", "ast"], ["BUN", "bun"], ["CREA", "creatinine"], ["Creatinine", "creatinine"],
    ["ALKP", "alkaline_phosphatase"], ["Alkaline phosphatase", "alkaline_phosphatase"], ["ALB", "albumin"], ["TP", "total_protein"],
    ["ALB/GLOB", "albumin_globulin_ratio"], ["BUN/CREA", "bun_creatinine_ratio"], ["Ca++", "calcium"], ["K", "potassium"]]) {
    assert.equal(analyteKey(printed), key, printed);
  }
  assert.equal(analyteKey("Fructosamine"), "fructosamine");
  assert.equal(analyteKey("Plasma protein"), "plasma_protein");
});

test("a chemistry line saved before the panel had names is charted on the panel's line, a PCV is not moved", () => {
  assert.equal(chartAnalyte("alt_sgpt"), "alt");
  assert.equal(chartAnalyte("tp"), "total_protein");
  assert.equal(chartAnalyte("pcv"), "pcv");
});
