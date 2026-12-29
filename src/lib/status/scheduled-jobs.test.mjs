import test from "node:test";
import assert from "node:assert/strict";
import { writerProblem } from "./scheduled-jobs.ts";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const ran = (hoursAgo, more = {}) => ({ last_outcome: "ok", last_ran_at: new Date(NOW - hoursAgo * 3_600_000).toISOString(), fail_runs: 0, ...more });

test("a job with no row at all warns (#stkjb: drive-links stood aside every tick and never wrote one)", () => {
  assert.equal(writerProblem("drive-links", undefined, NOW), "overdue");
});

test("a job skipped for more than two days warns, whether it is nightly or quarter-hourly", () => {
  assert.equal(writerProblem("drive-links", ran(49), NOW), "overdue");
  assert.equal(writerProblem("calendar-sweep", ran(49), NOW), "overdue");
});

test("up to two days is not overdue: a nightly job is fine, a quarter-hourly one is only late", () => {
  assert.equal(writerProblem("drive-links", ran(48), NOW), null);
  assert.equal(writerProblem("calendar-sweep", ran(48), NOW), "stale");
  assert.equal(writerProblem("calendar-sweep", ran(1), NOW), null);
});

test("a repeatedly failing run stays a failure (red), however old", () => {
  assert.equal(writerProblem("drive-links", ran(72, { last_outcome: "failed", fail_runs: 2 }), NOW), "failed");
});
