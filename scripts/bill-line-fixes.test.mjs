import test from "node:test";
import assert from "node:assert/strict";
import { validateEntry, planEntry } from "./lib/bill-line-fixes.mjs";

// Every id here is invented.
const ID = "11111111-1111-1111-1111-111111111111";
const line = (o = {}) => ({ id: ID, premises_id: null, account_id: null, ...o });
const key = { date: "2026-09-18", amount: 222, account_ref: "A1" };

test("an entry must name one line and set something", () => {
  assert.ok(validateEntry({}).length);
  assert.ok(validateEntry({ line: ID }).some((m) => /sets nothing/.test(m)));
  assert.deepEqual(validateEntry({ ...key, covers_month: "2026-08-01" }), []);
  assert.deepEqual(validateEntry({ line: ID, premises: "Shelter" }), []);
});
test("covers_month must be a first of month; reading must be non-negative numbers", () => {
  assert.ok(validateEntry({ line: ID, covers_month: "2026-08-15" }).length);
  assert.ok(validateEntry({ line: ID, reading: { opening: -1 } }).length);
  assert.ok(validateEntry({ line: ID, reading: { foo: 1 } }).length);
});
test("covers_month is set on exactly one line", () => {
  const p = planEntry({ ...key, covers_month: "2026-08-01" }, { lines: [line()], premises: [], readings: [] });
  assert.match(p.sql, /update bill_lines set covers_month = '2026-08-01' where id = '1111/);
});
test("zero or two matching lines are refused", () => {
  for (const n of [0, 2]) assert.match(planEntry({ ...key, covers_month: "2026-08-01" }, { lines: Array(n).fill(line()), premises: [], readings: [] }).problem, /need exactly 1/);
});
test("a premises-only placement clears the account and refuses a line already placed", () => {
  const e = { line: ID, premises: "Shelter" };
  const p = planEntry(e, { lines: [line()], premises: [{ id: "p1" }], readings: [] });
  assert.match(p.sql, /premises_id = 'p1', account_id = null/);
  assert.match(planEntry(e, { lines: [line({ account_id: "a" })], premises: [{ id: "p1" }], readings: [] }).problem, /already/);
  assert.match(planEntry(e, { lines: [line()], premises: [], readings: [] }).problem, /properties/);
});
test("a reading fix sets only the fields given, on exactly one reading", () => {
  const e = { line: ID, reading: { opening: 936 } };
  const p = planEntry(e, { lines: [line()], premises: [], readings: [{ id: "r1" }] });
  assert.equal(p.sql, "update meter_readings set opening_reading = 936 where id = 'r1';");
  assert.match(planEntry(e, { lines: [line()], premises: [], readings: [] }).problem, /meter readings/);
});
