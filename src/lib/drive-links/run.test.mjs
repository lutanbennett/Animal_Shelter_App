import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DRIVE_ID_COLUMN } from "../../../scripts/lib/drive-id-check.mjs";
import { advance, batchesFor, dueShelter, foldChanges } from "./run.ts";

test("0555's column pattern is still DRIVE_ID_COLUMN", () => {
  const dir = new URL("../../../supabase/migrations/", import.meta.url);
  const file = readdirSync(dir).find((f) => f.startsWith("0555_"));
  const sql = readFileSync(new URL(file, dir), "utf8");
  assert.equal(/c\.column_name ~ '([^']+)'/.exec(sql)?.[1], DRIVE_ID_COLUMN);
});

test("one shelter is picked: never checked first, then the oldest, and none checked in the last 20 hours", () => {
  const now = Date.UTC(2026, 11, 18);
  const at = (id, hours) => ({ id, uses_environment_google: false, drive_change_tokens: hours === null ? null : { page_token: "1", credential: "x", baseline_done: true, caught_up_at: new Date(now - hours * 3600_000).toISOString() } });
  assert.equal(dueShelter([at("a", 30), at("b", null), at("c", 50)], now).id, "b");
  assert.equal(dueShelter([at("a", 30), at("c", 50)], now).id, "c");
  assert.equal(dueShelter([at("a", 19)], now), null);
});

test("a pass under way is carried on before any other shelter, however recently the others were checked", () => {
  const now = Date.UTC(2026, 11, 30);
  const under = { id: "u", uses_environment_google: false, drive_link_checks: { checked_at: new Date(now - 3600_000).toISOString() }, drive_link_progress: { started_at: new Date(now - 60_000).toISOString() } };
  const never = { id: "n", uses_environment_google: false, drive_link_checks: null, drive_link_progress: null };
  assert.equal(dueShelter([never, under], now).id, "u");
});

test("batches follow the budget left, one at least when it fits, ten at most", () => {
  assert.equal(batchesFor(4), 0);
  assert.equal(batchesFor(5), 1);
  assert.equal(batchesFor(9), 4);
  assert.equal(batchesFor(Infinity), 10);
});

test("a pass resumes: totals and dead rows carry over, and it ends only when nothing is left", () => {
  const rows = (...ids) => ids.map((drive_id) => ({ table_name: "attachments", column_name: "drive_file_id", row_id: `r-${drive_id}`, drive_id }));
  const verdicts = (o) => new Map(Object.entries(o).map(([id, group]) => [id, { group, why: group === "gone" ? "404" : undefined }]));
  const first = advance(null, { remaining: 4, rows: rows("a", "b") }, ["a", "b"], { verdicts: verdicts({ a: "gone", b: "resolves" }) });
  assert.deepEqual([first.reached, first.remaining, first.asked, first.unasked, first.dead.length], [["a", "b"], 2, 2, 0, 1]);
  const before = { started_at: "x", after_id: "b", ids_asked: first.asked, ids_unasked: first.unasked, dead: first.dead };
  const last = advance(before, { remaining: 2, rows: rows("c", "d") }, ["c", "d"], { verdicts: verdicts({ c: "unasked", d: "gone" }) });
  assert.deepEqual([last.remaining, last.asked, last.unasked, last.dead.map((d) => d.drive_id)], [0, 3, 1, ["a", "d"]]);
});

test("ids the budget did not reach stay for the next call", () => {
  const slice = { remaining: 5, rows: [] };
  const short = advance(null, slice, ["a", "b"], { verdicts: new Map([["a", { group: "resolves" }]]) });
  assert.deepEqual([short.reached, short.remaining, short.asked], [["a"], 4, 1]);
});

test("a first pass still to run is due at once; a refused account (no token) only once a day", () => {
  const now = Date.UTC(2027, 0, 2);
  const row = (id, page_token, baseline_done) => ({ id, drive_change_tokens: { page_token, credential: "x", baseline_done, caught_up_at: new Date(now - 3600_000).toISOString() } });
  assert.equal(dueShelter([row("new", "5", false)], now).id, "new");
  assert.equal(dueShelter([row("refused", "", false), row("done", "5", true)], now), null);
});

test("changes: deleted and binned files are gone, restored ones are back, and the last word wins", () => {
  const out = foldChanges([
    { fileId: "a", removed: true },
    { fileId: "b", removed: false, file: { trashed: true } },
    { fileId: "c", removed: false, file: { trashed: true } },
    { fileId: "c", removed: false, file: { trashed: false } },
    { removed: true },
  ]);
  assert.deepEqual(out, { gone: [{ drive_id: "a", answer: "404" }, { drive_id: "b", answer: "trashed" }], back: ["c"] });
});
