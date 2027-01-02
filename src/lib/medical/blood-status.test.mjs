import test from "node:test";
import assert from "node:assert/strict";
import { bloodStatus, addMonthsIso } from "./blood-status.ts";

const v = (value, low, high) => ({ value, qualifier: null, range_low: low, range_high: high });
const cbc = (date, values = []) => ({ date, typeName: "CBC", values });
const chem = (date, values = []) => ({ date, typeName: "Chemistry", values });
const today = "2027-01-02";

test("never done: no blood test of any type", () => {
  assert.deepEqual(bloodStatus([], 6, today), { kind: "never" });
});

test("overdue: other tests but never a CBC, with no due date", () => {
  assert.deepEqual(bloodStatus([chem("2026-12-01", [v(1, 0, 2)])], 6, today), { kind: "overdue", dueOn: null });
});

test("overdue wins over out-of-range results", () => {
  assert.deepEqual(bloodStatus([cbc("2026-01-01", [v(99, 0, 2)])], 6, today), { kind: "overdue", dueOn: "2026-07-01" });
});

test("due today is not overdue", () => {
  assert.equal(bloodStatus([cbc("2026-07-02", [v(1, 0, 2)])], 6, today).kind, "inRange");
});

test("out of range: the latest day's tests together, a chemistry beside the CBC", () => {
  const tests = [cbc("2026-12-20", [v(1, 0, 2)]), chem("2026-12-20", [v(9, 0, 2)])];
  assert.deepEqual(bloodStatus(tests, 6, today), { kind: "outOfRange" });
});

test("an older day's out-of-range value does not count", () => {
  const tests = [cbc("2026-12-20", [v(1, 0, 2)]), cbc("2026-11-01", [v(9, 0, 2)])];
  assert.deepEqual(bloodStatus(tests, 6, today), { kind: "inRange" });
});

test("in date with no values typed: no chip", () => {
  assert.equal(bloodStatus([cbc("2026-12-20")], 6, today), null);
});

test("deceased or adopted: no chip", () => {
  assert.equal(bloodStatus([], 6, today, { deceased: true }), null);
  assert.equal(bloodStatus([], 6, today, { adopted: true }), null);
});

test("CBC found by the stored name, as the form does", () => {
  assert.equal(bloodStatus([{ date: "2026-12-20", typeName: "CBC (in-house)", values: [v(1, 0, 2)] }], 6, today).kind, "inRange");
});

test("month arithmetic clamps like Postgres", () => {
  assert.equal(addMonthsIso("2026-08-31", 6), "2027-02-28");
  assert.equal(addMonthsIso("2026-12-15", 1), "2027-01-15");
});
