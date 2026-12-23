// The branch sweep printed in .claude/skills/clean-streams/SKILL.md must list a branch that is left only on origin.
// It used 'remotes/origin/claude/*' until 2026-12-23: `git branch --list` matches the short name, so that matched
// nothing and gave no error. This runs the patterns the skill really prints, in a throwaway repo.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const skill = readFileSync(new URL("../.claude/skills/clean-streams/SKILL.md", import.meta.url), "utf8");

test("the clean-streams branch sweep lists local and origin-only claude branches", () => {
  const line = skill.split(/\r?\n/).find((l) => /^git .*branch -a --list /.test(l));
  assert.ok(line, "the skill still prints a `git ... branch -a --list` command");
  const patterns = [...line.matchAll(/'([^']+)'/g)].map((m) => m[1]);

  const dir = mkdtempSync(join(tmpdir(), "clean-streams-"));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=none", ...args], { cwd: dir, encoding: "utf8" });
  try {
    git("init", "-q", "-b", "main");
    git("commit", "-q", "--allow-empty", "-m", "base");
    git("branch", "claude/local-only");
    git("update-ref", "refs/remotes/origin/claude/origin-only", "HEAD");
    const listed = git("branch", "-a", "--list", ...patterns).split("\n").map((l) => l.trim()).filter(Boolean).sort();
    assert.deepEqual(listed, ["claude/local-only", "remotes/origin/claude/origin-only"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
