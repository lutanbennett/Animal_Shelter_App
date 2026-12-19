import test from "node:test";
import assert from "node:assert/strict";
import { judge } from "./lib/nightly-runs.mjs";

const now = Date.parse("2026-12-19T00:00:00Z");
const r = (c, d) => ({ conclusion: c, createdAt: `${d}T07:00:00Z` });

test("green", () => assert.equal(judge("x", [r("success", "2026-12-18")], now).status, "GREEN"));
test("red names the first red night", () => {
  const j = judge("x", [r("failure", "2026-12-18"), r("failure", "2026-12-17"), r("success", "2026-12-16")], now);
  assert.equal(j.status, "RED");
  assert.match(j.detail, /since 2026-12-17/);
});
test("stale over 48h", () => assert.equal(judge("x", [r("success", "2026-12-15")], now).status, "STALE"));
test("no gh is UNKNOWN, never green", () => assert.equal(judge("x", null, now).status, "UNKNOWN"));
test("empty is UNKNOWN", () => assert.equal(judge("x", [], now).status, "UNKNOWN"));

import { plan } from "./nightly-watch.mjs";
test("watch: red opens, then comments, green closes", () => {
  assert.equal(plan("failure", null).do, "create");
  assert.equal(plan("failure", 5).do, "comment");
  assert.equal(plan("success", 5).do, "close");
  assert.equal(plan("success", null).do, "nothing");
  assert.equal(plan("cancelled", 5).do, "nothing");
});
