import test from "node:test";
import assert from "node:assert/strict";
import { readAllPaged } from "./paged-read.ts";
import { classifyStaged, MIN_AGE_DAYS } from "../../../scripts/lib/staged-orphans.mjs";

// A fake API that, like PostgREST, returns at most 1,000 rows per request.
const table = Array.from({ length: 2500 }, (_, i) => ({ drive_file_id: `f${i}` }));
const api = async (from, to) => ({ data: table.slice(from, Math.min(to, from + 999) + 1), error: null });

test("a waiting upload past row 1,000 is still read, so it survives the sweep (CR-20)", async () => {
  const rows = await readAllPaged(api);
  assert.equal(rows.length, 2500);
  const now = Date.now();
  const old = new Date(now - (MIN_AGE_DAYS + 5) * 86_400_000).toISOString();
  const r = classifyStaged([{ id: "f2400", createdTime: old }, { id: "stray", createdTime: old }], rows.map((x) => x.drive_file_id), now, MIN_AGE_DAYS);
  assert.deepEqual(r.orphans.map((o) => o.id), ["stray"]);
});

test("a failed page throws instead of returning a short list", async () => {
  await assert.rejects(readAllPaged(async (from) => (from ? { data: null, error: { message: "boom" } } : { data: table.slice(0, 1000), error: null })), /boom/);
});
