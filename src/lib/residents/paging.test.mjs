import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAGE_SIZE, pageCount, pageRange, parsePage, readAllRows } from "./paging.ts";

test("parsePage: junk and below 1 are page 1", () => {
  for (const bad of [undefined, "", "0", "-3", "abc", "2.5", ["2"]]) assert.equal(parsePage(bad), 1);
  assert.equal(parsePage("7"), 7);
});

test("pageCount and pageRange", () => {
  assert.equal(pageCount(0), 1);
  assert.equal(pageCount(50), 1);
  assert.equal(pageCount(51), 2);
  assert.deepEqual(pageRange(2, 212), { from: 51, to: 100 });
  assert.deepEqual(pageRange(5, 212), { from: 201, to: 212 });
});

// A stand-in for the API: never more than 1000 rows a request, as production's.
function fakeApi(total) {
  const all = Array.from({ length: total }, (_, i) => ({ resident_id: `r${i}` }));
  return (from, to) => Promise.resolve({ data: all.slice(from, Math.min(to, from + 999) + 1), error: null });
}

test("the export's read returns EVERY resident, past the 1000-row ceiling and past one page", async () => {
  for (const n of [0, 49, 51, 1000, 2345]) {
    const rows = await readAllRows(fakeApi(n));
    assert.equal(rows.length, n);
    assert.equal(new Set(rows.map((r) => r.resident_id)).size, n);
  }
  assert.ok(2345 > PAGE_SIZE);
});

test("a failed read throws rather than returning a short list", async () => {
  await assert.rejects(readAllRows(() => Promise.resolve({ data: null, error: { message: "boom" } })), /boom/);
});

test("nobody caps the shared query: listQuery has no range or limit, and the export reads through listAllRows", () => {
  const lv = readFileSync(new URL("./list-view.ts", import.meta.url), "utf8");
  const body = lv.slice(lv.indexOf("export function listQuery"), lv.indexOf("export async function listAllRows"));
  assert.ok(body.length > 100);
  assert.doesNotMatch(body, /\.(range|limit)\(/);
  const route = readFileSync(new URL("../../app/residents/export/route.ts", import.meta.url), "utf8");
  assert.match(route, /listAllRows/);
  assert.doesNotMatch(route, /listPage|PAGE_SIZE|\.range\(|\.limit\(/);
});
