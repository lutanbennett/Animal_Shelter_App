import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { COUNT_KEYS, REVIEW_TILES, partsFrom, partOpens } from "./queues.ts";

const rows = COUNT_KEYS.map((k, i) => ({ queue: k, waiting: i }));

test("every counted key comes back as a number when the answer holds it", () => {
  const c = partsFrom(rows);
  for (const k of COUNT_KEYS) assert.ok("n" in c[k], k);
  assert.deepEqual(c["photos.residents"], { n: 0 });
});

test("an absent key is a failure, never a zero", () => {
  const c = partsFrom(rows.filter((r) => r.queue !== "bills.slips"));
  assert.deepEqual(c["bills.slips"], { failed: true });
  assert.ok("n" in c["bills.review"]);
});

test("an error, a null answer or a non-number is a failure for every part", () => {
  for (const c of [partsFrom(null, new Error("boom")), partsFrom(rows, new Error("boom")), partsFrom(null), partsFrom([{ queue: "photos.who", waiting: null }])]) {
    assert.ok("failed" in c["photos.who"]);
  }
  assert.equal(Object.values(partsFrom(null, new Error("x"))).some((v) => "n" in v), false);
});

test("the tiles list exactly the counted keys, once each, and name no role", () => {
  const keys = REVIEW_TILES.flatMap((t) => t.parts.map((p) => p.key));
  assert.deepEqual([...keys].sort(), [...COUNT_KEYS].sort());
  assert.equal(REVIEW_TILES.length, 13);
  assert.equal(COUNT_KEYS.length, 19);
  assert.doesNotMatch(readFileSync(new URL("./queues.ts", import.meta.url), "utf8"), /roleKey|role\.key|"volunteer"|"management"|"doctor"/);
});

test("the counted keys equal the keys the migration's function returns", () => {
  const sql = readFileSync(new URL("../../../supabase/migrations/0671_waiting_counts_animal_reports.sql", import.meta.url), "utf8");
  const body = sql.slice(sql.indexOf("create or replace function private.waiting_counts_for"), sql.indexOf("revoke all on function private.waiting_counts_for"));
  const found = new Set([...body.matchAll(/select '([a-z_.]+)'(?:::text)?,|union all select '([a-z_.]+)',|\('(translations\.[a-z]+)',/g)].map((m) => m[1] || m[2] || m[3]).filter((k) => !k.startsWith("overlap.")));
  assert.deepEqual([...found].sort(), [...COUNT_KEYS].sort());
});

test("a part with no hub-card answer for a login opens only when its own activity is held", () => {
  const none = { isAdmin: false, cells: {} };
  const photos = { isAdmin: false, cells: { "photos.approve": 2 } };
  const admin = { isAdmin: true, cells: {} };
  const part = (k) => REVIEW_TILES.flatMap((t) => t.parts).find((p) => p.key === k);
  assert.equal(partOpens(none, part("photos.who")), false);
  assert.equal(partOpens(photos, part("photos.who")), true);
  assert.equal(partOpens(photos, part("bills.review")), false);
  assert.equal(partOpens(admin, part("files.held")), true);
  assert.equal(partOpens(photos, part("files.held")), false);
  const bills = { isAdmin: false, cells: { "bills.record": 2 } };
  assert.equal(partOpens(none, part("uploads.staged")), false);
  assert.equal(partOpens(bills, part("uploads.staged")), true, "any card that reads an upload type opens the list");
});

test("waiting_counts is called from the hub page and the home total, nowhere else", () => {
  const hits = [];
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) { if (e !== "node_modules" && e !== ".next") walk(p); continue; }
      if (!/\.(ts|tsx|mjs)$/.test(e) || /\.test\.mjs$/.test(e)) continue;
      if (/waiting_counts/.test(readFileSync(p, "utf8"))) hits.push(p.replace(/\\/g, "/"));
    }
  };
  walk("src");
  assert.deepEqual(hits.filter((h) => /rpc\(\s*["']waiting_counts/.test(readFileSync(h, "utf8"))), ["src/app/admin/WaitingOnHome.tsx", "src/app/review/page.tsx"]);
});
