import { test } from "node:test";
import assert from "node:assert/strict";
import { plusMonths, vaccineRows } from "./vaccine-due.ts";

test("months are added as the database adds them", () => {
  assert.equal(plusMonths("2024-12-01", 24), "2026-12-01");
  assert.equal(plusMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(plusMonths("2024-02-29", 12), "2025-02-28");
});

test("never given a mandatory vaccine is overdue; an optional one never given has no row", () => {
  const types = [
    { id: "r", is_mandatory: true, interval_months: 24 },
    { id: "o", is_mandatory: false, interval_months: 12 },
  ];
  const dose = (resident_id, date_administered, immunization_type_id = "r") => ({ resident_id, immunization_type_id, date_administered });
  const rows = vaccineRows(["never", "old", "fresh", "today"], types, [dose("old", "2024-12-01"), dose("fresh", "2024-12-01"), dose("fresh", "2026-06-01"), dose("today", "2024-12-30")], "2026-12-30");
  assert.deepEqual(rows.map((r) => [r.resident_id, r.is_overdue, r.next_due_date]), [
    ["never", true, null],
    ["old", true, "2026-12-01"],
    ["fresh", false, "2028-06-01"],
    ["today", false, "2026-12-30"],
  ]);
});
