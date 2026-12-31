import test from "node:test";
import assert from "node:assert/strict";
import { buildTrends, rangeText, unitKey } from "./blood-trends.ts";

const tests = [{ id: "a", date: "2026-10-01" }, { id: "b", date: "2026-12-01" }];
const v = (blood_test_id, analyte, value, unit = "%", extra = {}) => ({
  blood_test_id, analyte, printed_name: null, value, qualifier: null, value_text: null, unit,
  range_low: 10, range_high: 20, range_text: null, ...extra,
});

test("dates newest first, standard lines in report order, the rest under more", () => {
  const t = buildTrends(tests, [v("a", "platelets", 15), v("b", "wbc", 25), v("a", "mpv", 1), v("a", "wbc", 5)]);
  assert.deepEqual(t.dates, ["2026-12-01", "2026-10-01"]);
  assert.deepEqual(t.standard.map((l) => l.analyte), ["wbc", "platelets"]);
  assert.deepEqual(t.more.map((l) => l.analyte), ["mpv"]);
  assert.deepEqual(t.standard[0].points.map((p) => [p.value, p.flag]), [[5, "low"], [25, "high"]]);
});

test("spelling of a unit does not split a line, a different unit does", () => {
  const t = buildTrends(tests, [v("a", "wbc", 7, "x10³/uL"), v("b", "wbc", 8, "10^3/µL"), v("b", "wbc", 60, "%")]);
  assert.equal(t.standard.length, 2);
  assert.equal(unitKey("X10^3 / µL"), unitKey("10^3/uL"));
});

test("text results fill a cell but are not charted; values of other tests are ignored", () => {
  const t = buildTrends(tests, [v("a", "bilirubin", null, null, { value_text: "negative" }), v("zz", "wbc", 1)]);
  assert.equal(t.standard.length, 0);
  assert.equal(t.more[0].cells["2026-10-01"].length, 1);
  assert.equal(t.more[0].points.length, 0);
});

test("range text", () => {
  assert.equal(rangeText({ range_low: null, range_high: 5, range_text: null }), "≤ 5");
  assert.equal(rangeText({ range_low: null, range_high: null, range_text: null }), null);
});

test("chemistry lines follow the CBC, and an older spelling joins the named line", () => {
  const t = buildTrends(tests, [v("a", "alt_sgpt", 40, "U/L"), v("b", "alt", 50, "U/L"), v("a", "creatinine", 1, "mg/dL"), v("a", "wbc", 9)]);
  assert.deepEqual(t.standard.map((l) => l.analyte), ["wbc", "creatinine", "alt"]);
  assert.deepEqual(t.standard[2].points.map((p) => p.value), [40, 50]);
  assert.equal(t.more.length, 0);
});
