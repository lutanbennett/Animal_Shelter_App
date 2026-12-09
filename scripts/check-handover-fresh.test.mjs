// Proves check-handover-fresh both ways against a throwaway repo, and that it cannot be swapped to `git show`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkHandoverFresh, editionOf } from "./lib/handover-fresh.mjs";

const g = (cwd, ...a) => execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...a], { stdio: "pipe" });
const head = (n) => `# Planner handover — edition \`${n}\`, 2026-12-09\n\nbody\n`;

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "hfresh-"));
  mkdirSync(join(dir, "docs"));
  g(dir, "init", "-q", "-b", "main");
  for (const n of [786, 787]) {
    writeFileSync(join(dir, "docs", "planner-handover.md"), head(n));
    g(dir, "add", "-A");
    g(dir, "commit", "-q", "-m", `edition ${n}`);
  }
  return dir;
}

test("editionOf reads the edition number", () => {
  assert.equal(editionOf("# Planner handover — edition `787`, 2026-12-09"), 787);
  assert.equal(editionOf("nothing"), null);
});

test("fresh is quiet: local equals the ref", () => {
  const dir = fixture();
  try {
    assert.equal(checkHandoverFresh(dir, "main").status, "CURRENT");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("stale says so and names both editions", () => {
  const dir = fixture();
  try {
    writeFileSync(join(dir, "docs", "planner-handover.md"), head(786)); // working tree behind the ref
    const r = checkHandoverFresh(dir, "main");
    assert.equal(r.status, "STALE");
    assert.match(r.detail, /786/);
    assert.match(r.detail, /787/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("an unreadable ref is UNKNOWN, never CURRENT", () => {
  const dir = fixture();
  try {
    assert.equal(checkHandoverFresh(dir, "no-such-ref").status, "UNKNOWN");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the remote read never uses `git show` (it reports fresh by accident in Git Bash)", () => {
  const src = readFileSync(fileURLToPath(new URL("./lib/handover-fresh.mjs", import.meta.url)), "utf8");
  const code = src.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(code, /["']show["']|git show/);
  assert.match(code, /["']grep["']/);
});
