import test from "node:test";
import assert from "node:assert/strict";
import { groupRows, isNewArrival, parseWindow } from "./health-schedule.ts";

const row = (o) => ({ residentId: "r", name: "A", what: "Blood test", kind: "blood", last: null, next: null,
  isOverdue: false, never: false, hasInterval: true, intakeDate: "2026-01-01", ...o });
const today = "2026-12-06";

test("14 days' grace counts from intake, today included", () => {
  assert.equal(isNewArrival("2026-12-06", today), true);
  assert.equal(isNewArrival("2026-11-23", today), true);
  assert.equal(isNewArrival("2026-11-22", today), false);
  assert.equal(isNewArrival(null, today), false);
});

test("a new arrival who is never tested is shown apart, not overdue", () => {
  const g = groupRows([row({ isOverdue: true, never: true, intakeDate: "2026-12-01" }),
    row({ name: "B", isOverdue: true, never: true })], today, 30);
  assert.equal(g.overdue.length, 1);
  assert.equal(g.newArrivals.length, 1);
});

test("never-done sorts before dated overdue; upcoming obeys the window", () => {
  const g = groupRows([
    row({ name: "D", isOverdue: true, next: "2026-11-01" }),
    row({ name: "N", isOverdue: true, never: true }),
    row({ name: "S", next: "2026-12-20" }),
    row({ name: "F", next: "2027-03-01" }),
  ], today, 30);
  assert.deepEqual(g.overdue.map((r) => r.name), ["N", "D"]);
  assert.deepEqual(g.upcoming.map((r) => r.name), ["S"]);
});

test("a given type with no interval is its own group", () => {
  const g = groupRows([row({ hasInterval: false, last: "2026-01-01" })], today, 30);
  assert.equal(g.noInterval.length, 1);
  assert.equal(g.overdue.length + g.upcoming.length, 0);
});

test("window defaults to 30", () => {
  assert.equal(parseWindow(undefined), 30);
  assert.equal(parseWindow("7"), 7);
  assert.equal(parseWindow("99"), 30);
});
