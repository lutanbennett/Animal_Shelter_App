import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTotalUpload, sizeLevel, sizeReport, ALLOW_LARGE_FLAG } from "./lib/worker-size.mjs";

test("parses wrangler's Total Upload line", () => {
  assert.equal(parseTotalUpload("Total Upload: 49165.12 KiB / gzip: 9000 KiB"), 49165.12);
  assert.equal(parseTotalUpload("Total Upload: 48.0 MiB / gzip: 9 MiB"), 48 * 1024);
  assert.equal(parseTotalUpload("nothing here"), null);
});
test("levels at 48 and 56 MiB", () => {
  assert.equal(sizeLevel(47 * 1024), "ok");
  assert.equal(sizeLevel(48 * 1024), "warn");
  assert.equal(sizeLevel(56 * 1024), "stop");
});
test("stops past 56 MiB unless the flag is given, and names the flag", () => {
  const r = sizeReport({ kib: 57 * 1024 });
  assert.equal(r.stop, true);
  assert.match(r.lines.join("\n"), new RegExp(ALLOW_LARGE_FLAG));
  assert.equal(sizeReport({ kib: 57 * 1024, allowLarge: true }).stop, false);
});
test("warns but never stops at 49 MiB, and shows the change", () => {
  const r = sizeReport({ kib: 49 * 1024, previous: { kib: 44 * 1024, when: "2026-12-22" } });
  assert.equal(r.stop, false);
  assert.match(r.lines.join("\n"), /WARNING/);
  assert.match(r.lines.join("\n"), /\+5\.0 MiB/);
});
