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

// --staged (2026-12-09): the hook's mode, HEAD against the index, exit 3 on a finding, in a throwaway repo.
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

test("--staged: fails (3) on a staged edit that leaves the tag, passes (0) once the tag moves", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "tagguard-"));
  const g = (...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "core.hooksPath=", ...a], { cwd: dir, stdio: "ignore" });
  mkdirSync(join(dir, "scripts/lib"), { recursive: true });
  mkdirSync(join(dir, "docs"));
  for (const f of ["check-backlog-tags.mjs", "lib/backlog-tag-guard.mjs", "lib/backlog-waiting.mjs"]) copyFileSync(join(here, f), join(dir, "scripts", f));
  g("init", "-q");
  writeFileSync(join(dir, "docs/backlog.md"), BASE);
  g("add", "."); g("commit", "-qm", "base");
  const run = () => spawnSync("node", ["scripts/check-backlog-tags.mjs", "--staged"], { cwd: dir, encoding: "utf8" });
  writeFileSync(join(dir, "docs/backlog.md"), doc(item(" ", "aaaaa", "Only Lutan's step is left.", "buildable since:2026-11-30")));
  g("add", "docs/backlog.md");
  const bad = run();
  assert.equal(bad.status, 3, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /#aaaaa/);
  writeFileSync(join(dir, "docs/backlog.md"), doc(item(" ", "aaaaa", "Only Lutan's step is left.", "lutan since:2026-12-09")));
  g("add", "docs/backlog.md");
  assert.equal(run().status, 0);
});
