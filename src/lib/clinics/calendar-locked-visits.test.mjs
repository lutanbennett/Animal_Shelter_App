import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summariseStage } from "../../../worker/writer-runs.mjs";

// #stkjb: a deceased animal's visit stayed queued for ever, because the lock refused the sweep's stamp and nobody asked.
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const sql = read("../../../supabase/migrations/0653_calendar_queue_past_locked_visits.sql");
const code = read("./calendar-sync.ts");

test("the deceased lock lets every column the sweep writes through", () => {
  const list = /v_visit_columns text\[\] := array\[([^\]]*)\]/.exec(sql)[1];
  for (const column of ["calendar_event_id", "calendar_synced_at", "calendar_error", "calendar_out_of_date_at", "calendar_etag", "calendar_event_updated_at"]) {
    assert.ok(list.includes(`'${column}'`), column);
  }
  // A generated column is empty in a BEFORE trigger, so without this every update of a locked visit is refused (0564).
  assert.ok(list.includes("'clinic_flag'"));
});

test("a completed visit with no event is not marked for the calendar", () => {
  assert.match(sql, /new\.status = 'completed' and new\.calendar_event_id is null and new\.archived_at is null then\n\s+new\.calendar_out_of_date_at := null;/);
});

test("no write of a visit goes unasked", () => {
  assert.doesNotMatch(code, /then\(undefined, \(\) => undefined\)/);
  assert.match(code, /const \{ error \} = await write;/);
});

test("a visit that could not be saved makes the run a failed one", () => {
  assert.match(read("../../../worker/index.mjs"), /body\?\.unsaved\) \{\n\s+return `calendar-sweep: failed, /);
  assert.equal(summariseStage("calendar-sweep: failed, 2 visit(s) could not be saved").outcome, "failed");
});
