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

import { act, plan } from "./nightly-watch.mjs";
test("watch: red opens, then comments, green closes", () => {
  assert.equal(plan("failure", null).do, "create");
  assert.equal(plan("failure", 5).do, "comment");
  assert.equal(plan("success", 5).do, "close");
  assert.equal(plan("success", null).do, "nothing");
  assert.equal(plan("cancelled", 5).do, "nothing");
});
test("watch: each decision makes exactly its own gh calls, and green with no issue makes none", () => {
  const calls = (conclusion, open) => {
    const made = [];
    act(plan(conclusion, open), { name: "X", url: "u", open }, (...a) => made.push(a.slice(0, 3).join(" ")));
    return made;
  };
  assert.deepEqual(calls("success", null), []);
  assert.deepEqual(calls("cancelled", 5), []);
  assert.deepEqual(calls("failure", null), ["issue create --title"]);
  assert.deepEqual(calls("failure", 5), ["issue comment 5"]);
  assert.deepEqual(calls("success", 5), ["issue comment 5", "issue close 5"]);
});
