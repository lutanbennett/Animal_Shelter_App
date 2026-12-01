// The four shapes of the backlog tag guard (docs/decisions/2026-12-01-backlog-tag-guard.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { compareBacklog } from "./lib/backlog-tag-guard.mjs";

const item = (box, id, title, tag) => `- [${box}] <!--#${id}--> **${title}** Body.${tag ? ` <!--waiting:${tag}-->` : ""}`;
const doc = (...lines) => ["# Backlog", "## Security", ...lines, "## Completed", ""].join("\n");
const BASE = doc(item(" ", "aaaaa", "Build the thing.", "buildable since:2026-11-30"));

test("open item's line changed, tag untouched: fails and names the item", () => {
  const head = doc(item(" ", "aaaaa", "Only Lutan's step is left.", "buildable since:2026-11-30"));
  const { faults } = compareBacklog(BASE, head);
  assert.equal(faults.length, 1);
  assert.match(faults[0].msg, /#aaaaa/);
});

test("open item's line changed, tag value changed or since re-stamped: passes", () => {
  for (const tag of ["lutan since:2026-12-01", "buildable since:2026-12-01"]) {
    const head = doc(item(" ", "aaaaa", "Only Lutan's step is left.", tag));
    assert.equal(compareBacklog(BASE, head).faults.length, 0, tag);
  }
});

test("only the tag changed, or nothing changed: passes", () => {
  assert.equal(compareBacklog(BASE, BASE).faults.length, 0);
  assert.equal(compareBacklog(BASE, doc(item(" ", "aaaaa", "Build the thing.", "parked since:2026-12-01"))).faults.length, 0);
});

test("ticked with its tag left on: a notice, never a failure", () => {
  const r = compareBacklog(BASE, doc(item("x", "aaaaa", "Build the thing.", "buildable since:2026-11-30")));
  assert.equal(r.faults.length, 0);
  assert.equal(r.notices.length, 1);
  assert.equal(compareBacklog(BASE, doc(item("x", "aaaaa", "Done.", null))).notices.length, 0);
});

test("a new item is not required to change a tag it never had", () => {
  const head = doc(item(" ", "aaaaa", "Build the thing.", "buildable since:2026-11-30"), item(" ", "bbbbb", "New.", "lutan since:2026-12-01"));
  const r = compareBacklog(BASE, head);
  assert.equal(r.faults.length, 0);
  assert.equal(r.counted.added, 1);
});

test("moving an item between sections unchanged is not an edit", () => {
  const moved = ["# Backlog", "## Architecture", item(" ", "aaaaa", "Build the thing.", "buildable since:2026-11-30"), "## Completed", ""].join("\n");
  assert.equal(compareBacklog(BASE, moved).faults.length, 0);
});
