import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readAllRows } from "../residents/paging.ts";
import { migrationDrift } from "../migration-drift.ts";

// CR-36: more than 1,000 applied names must all be read, in filename order.
test("a schema_migrations table of 2,300 names is read whole, in pages", async () => {
  const all = Array.from({ length: 2300 }, (_, i) => `${String(i).padStart(4, "0")}_x.sql`);
  let calls = 0;
  const rows = await readAllRows((from, to) => {
    calls++;
    return Promise.resolve({ data: all.slice(from, to + 1).map((filename) => ({ filename })), error: null });
  });
  assert.equal(rows.length, 2300);
  assert.equal(calls, 3);
  assert.deepEqual(migrationDrift(rows.map((r) => r.filename), all), { unapplied: [], missingFile: [] });
});

test("the health check reads schema_migrations through readAllRows, ordered by filename", () => {
  const src = readFileSync(new URL("../status/health.ts", import.meta.url), "utf8");
  assert.match(src, /readAllRows<[^\n]*schema_migrations[^\n]*\.order\("filename"\)\.range\(/);
});

// CR-37: a successful sync clears the stamp only if unchanged, so settled rows leave the sweep's 500-row window.
test("syncRow clears calendar_out_of_date_at conditionally after a non-failed outcome", () => {
  const src = readFileSync(new URL("./calendar-sync.ts", import.meta.url), "utf8");
  assert.match(src, /outcome !== "failed" && row\.calendar_out_of_date_at/);
  assert.match(src, /\.eq\("calendar_out_of_date_at", row\.calendar_out_of_date_at\)/);
});
