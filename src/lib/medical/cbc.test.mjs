import test from "node:test";
import assert from "node:assert/strict";
import { parseValue, rangeFlag, readCbcRows } from "./cbc.ts";

const read = (fields) => readCbcRows((n) => fields[n]);

test("a number, a limit, a word and an empty box", () => {
  assert.deepEqual(parseValue(" 7.2 "), { value: 7.2, qualifier: null, valueText: null });
  assert.deepEqual(parseValue("<0.1"), { value: 0.1, qualifier: "<", valueText: null });
  assert.deepEqual(parseValue("250,000"), { value: 250000, qualifier: null, valueText: null });
  assert.deepEqual(parseValue("negative"), { value: null, qualifier: null, valueText: "negative" });
  assert.equal(parseValue("  "), null);
});

test("outside the range on both sides; the edges are inside", () => {
  const f = (raw, lo, hi) => rangeFlag(parseValue(raw), lo, hi);
  assert.equal(f("5.9", 6, 17), "low");
  assert.equal(f("6", 6, 17), null);
  assert.equal(f("17", 6, 17), null);
  assert.equal(f("17.1", 6, 17), "high");
  assert.equal(f("17.1", null, null), null);
  assert.equal(f("<6", 6, 17), "low");
  assert.equal(f("<20", 6, 17), null);
  assert.equal(f(">17", 6, 17), "high");
});

test("a line with no value is skipped and nothing is filled in for it", () => {
  const r = read({ "cbc.mcv.unit": "fL", "cbc.mcv.low": "60", "cbc.rdw.value": "14" });
  assert.equal(r.ok, true);
  assert.deepEqual(r.rows, [
    { analyte: "rdw", printed_name: null, value: 14, qualifier: null, value_text: null, unit: null, range_low: null, range_high: null },
  ]);
});

test("a cell type as percentage and count is two rows; the same line twice is refused", () => {
  const both = { "cbc.neutrophils.value": "70", "cbc.neutrophils.unit": "%", "extra.0.name": "Neu #", "extra.0.value": "7000", "extra.0.unit": "/µL" };
  assert.deepEqual(read(both).rows.map((x) => [x.analyte, x.unit]), [["neutrophils", "%"], ["neutrophils", "/µL"]]);
  assert.equal(read({ ...both, "extra.0.unit": "%" }).key, "duplicateValue");
});

test("a range that is not a number, or a value with no usable name, is refused", () => {
  assert.equal(read({ "cbc.mcv.value": "70", "cbc.mcv.low": "sixty" }).key, "badRange");
  assert.equal(read({ "extra.0.value": "3" }).key, "extraNeedsName");
});

test("a chemistry form reads the chemistry boxes, and only those", async () => {
  const { panelOf, readCbcRows: read } = await import("./cbc.ts");
  assert.deepEqual([panelOf("CBC (Complete Blood Count)"), panelOf("Blood Chemistry Panel"), panelOf("Thyroid Panel")], ["cbc", "chemistry", null]);
  const form = { "cbc.alt.value": "40", "cbc.alt.unit": "U/L", "cbc.wbc.value": "9" };
  const out = read((n) => form[n], "chemistry");
  assert.deepEqual(out.ok && out.rows.map((r) => [r.analyte, r.value]), [["alt", 40]]);
});
