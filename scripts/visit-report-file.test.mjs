import assert from "node:assert/strict";
import { test } from "node:test";
import { decideVisit, hashMarker, reportPlanProblems, reportWriteSql } from "./lib/visit-report-file.mjs";

test("a file already attached is skipped, never filed twice", () => {
  assert.equal(decideVisit({ existing: [], already: { visit_id: "v", attachment_id: "a" } }).action, "skip");
});
test("one visit that day: attach; none: ask unless a create is given; two: ask", () => {
  assert.equal(decideVisit({ existing: [{ id: "v1" }] }).action, "attach");
  assert.equal(decideVisit({ existing: [] }).action, "ask");
  assert.equal(decideVisit({ existing: [], visit: { create: { clinic: "c", at: "2026-01-01T09:00" } } }).action, "create");
  assert.equal(decideVisit({ existing: [{ id: "a" }, { id: "b" }] }).action, "ask");
  assert.equal(decideVisit({ existing: [{ id: "a" }], visit: { create: { clinic: "c", at: "x" } } }).action, "ask");
});
test("plan problems and the write carries purpose report and the hash marker", () => {
  assert.equal(reportPlanProblems({ date: "2026-01-01", hash: "a".repeat(64), fileName: "x.pdf" }).length, 0);
  assert.ok(reportPlanProblems({ date: "nope", hash: "", fileName: "" }).length >= 3);
  const sql = reportWriteSql({ decision: { action: "attach", visitId: "00000000-0000-0000-0000-000000000000" }, resident: { id: "r" }, actor: "u", date: "2026-01-01", source: "t", fileName: "x.pdf", driveFileId: "d", hash: "b".repeat(64) });
  assert.match(sql, /'report'/);
  assert.ok(sql.includes(hashMarker("b".repeat(64))));
});
