import { test } from "node:test";
import assert from "node:assert/strict";
import { proposeDose, parseStrength } from "./dose.ts";
import { overlappingCourses, dayBefore } from "./courses.ts";

const base = { perKg: 10, perKgUnit: "mg", weightKg: 20, strengthValue: 400, strengthUnit: "mg" };

test("proposes tablets from mg/kg, weight and strength", () => {
  assert.equal(proposeDose(base), 0.5);
  assert.equal(proposeDose({ ...base, strengthValue: 0.4, strengthUnit: "g" }), 0.5);
  assert.equal(proposeDose({ ...base, perKg: 0.01, weightKg: 5, strengthValue: 50 }), 0.001);
});

test("asks when something is missing or IU meets a mass", () => {
  assert.equal(proposeDose({ ...base, weightKg: null }), null);
  assert.equal(proposeDose({ ...base, strengthValue: null, strengthUnit: null }), null);
  assert.equal(proposeDose({ ...base, perKgUnit: "IU" }), null);
  assert.equal(proposeDose({ ...base, strengthUnit: "IU" }), null);
});

test("strength is both or neither", () => {
  assert.deepEqual(parseStrength("", "mg"), { strength_value: null, strength_unit: null });
  assert.equal(parseStrength("4", ""), "invalid");
  assert.equal(parseStrength("0", "mg"), "invalid");
});

test("running courses of the same medicine", () => {
  const c = (id, start_date, end_date = null) => ({ id, medication_id: "m", start_date, end_date, dose_quantity: 1 });
  const found = overlappingCourses([c("a", "2026-01-01"), c("old", "2025-01-01", "2025-02-01")], "m", "2026-06-01", null);
  assert.deepEqual(found.replaceable.map((x) => x.id), ["a"]);
  assert.equal(found.blocked, null);
  assert.equal(overlappingCourses([c("a", "2026-06-01")], "m", "2026-06-01", null).blocked?.id, "a");
  assert.equal(overlappingCourses([c("a", "2026-07-01")], "m", "2026-06-01", "2026-06-30").blocked, null);
  assert.equal(dayBefore("2026-03-01"), "2026-02-28");
});
