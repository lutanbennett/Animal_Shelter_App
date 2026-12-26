import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkoutChangedProblems, pathsMovedBetween } from "./lib/checkout-guard.mjs";

const HEAD = "5ed5d1f63387aa11bb22cc33dd44ee55ff660011";
const OTHER = "a20c2575da907ee773f9f92bc157f0d27c5b5d6a";

test("an unchanged checkout is no problem — the normal deploy must not be refused", () => {
  assert.deepEqual(checkoutChangedProblems({ approvedHead: HEAD, head: HEAD, dirty: "" }), []);
});

test("an unguarded environment says nothing, because no commit was ever cleared", () => {
  assert.deepEqual(checkoutChangedProblems({ approvedHead: null, head: OTHER, dirty: " M src/app/page.tsx" }), []);
});

test("a commit landing mid-build is caught, and both commits are named", () => {
  const problems = checkoutChangedProblems({ approvedHead: HEAD, head: OTHER, dirty: "" });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /HEAD moved/);
  assert.match(problems[0], /5ed5d1f63387/);
  assert.match(problems[0], /a20c2575da90/);
});

test("the short forms are 12 characters, so they match the line the build prints", () => {
  const [problem] = checkoutChangedProblems({ approvedHead: HEAD, head: OTHER, dirty: "" });
  assert.ok(problem.includes(HEAD.slice(0, 12)) && !problem.includes(HEAD.slice(0, 13)));
});

test("a tree dirtied mid-build is caught and the files are listed", () => {
  const problems = checkoutChangedProblems({ approvedHead: HEAD, head: HEAD, dirty: " M docs/backlog.md\n?? scratch.txt" });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /no longer clean/);
  assert.match(problems[0], /docs\/backlog\.md/);
  assert.match(problems[0], /scratch\.txt/);
});

test("both faults at once are reported together, not one at a time", () => {
  assert.equal(checkoutChangedProblems({ approvedHead: HEAD, head: OTHER, dirty: " M docs/backlog.md" }).length, 2);
});

test("git failing to answer is its own message, NOT a false 'HEAD moved'", () => {
  const [problem] = checkoutChangedProblems({ approvedHead: HEAD, head: "", dirty: "" });
  assert.match(problem, /could not say what HEAD is/);
  assert.doesNotMatch(problem, /moved/);
});

test("blank lines in git's output do not become empty bullets", () => {
  const [problem] = checkoutChangedProblems({ approvedHead: HEAD, head: HEAD, dirty: " M a.md\n\n M b.md" });
  assert.doesNotMatch(problem, /\n {6}\n/);
});

// The logic above is only worth having where it is. A unit test cannot see
// placement, and placement is the whole mechanism: run it before the build and it
// re-asserts nothing, run it after the upload and the bundle has already gone.
test("deploy.mjs asks AFTER the build and BEFORE the upload, and sets approvedHead only once the guard passes", () => {
  const src = readFileSync(new URL("./deploy.mjs", import.meta.url), "utf8");
  const build = src.indexOf('run("npm run opennext:build"');
  const recheck = src.indexOf("checkoutChangedProblems({");
  const upload = src.indexOf('wrangler(["deploy", join(shrunkDir'); // the real upload (since #cfsiz t1; the dry run before it uploads nothing)
  const secrets = src.indexOf('wrangler(["secret", "bulk"');
  assert.ok(build > 0 && recheck > 0 && upload > 0 && secrets > 0, "all four landmarks still exist");
  assert.ok(recheck > build, "the re-check must come after the build, or it re-asserts nothing");
  assert.ok(recheck < upload, "the re-check must come before the deploy, or the bundle has already gone");
  assert.ok(recheck < secrets, "and before the secret push, which also leaves this machine");

  // approvedHead is the guard's verdict, not just "whatever HEAD was at startup":
  // assigned after the guard's own bail, so a refused deploy never records one.
  const guardBail = src.indexOf("deploys only from a clean, pushed main");
  const assign = src.indexOf("approvedHead = git(");
  assert.ok(assign > guardBail, "approvedHead is set only after the clean-main guard has passed");
  assert.match(src.slice(0, assign), /let approvedHead = null;/, "and defaults to null, so an unguarded environment re-asserts nothing");
});

const moved = (paths, dirty = "") => checkoutChangedProblems({ approvedHead: HEAD, head: OTHER, dirty, pathsMoved: () => paths });
const BACKLOG = ["docs/backlog.md", "docs/backlog-names.json"];

test("a documents-only move is allowed: the daily backlog fold-in", () => {
  assert.deepEqual(moved(BACKLOG), []);
  assert.deepEqual(moved(["README.md", "docs/decisions/x.md"]), []);
});

test("one src/ file among the documents refuses, and is named", () => {
  const [problem] = moved([...BACKLOG, "src/app/page.tsx"]);
  assert.match(problem, /HEAD moved.*src\/app\/page\.tsx/);
});

test("stricter than CI's rule: other file types under docs/, and anything unrecognised, refuse", () => {
  for (const path of ["docs/x.ts", "docs/google-identity-registry.json", "src/lib/manual/notes.md", "package.json", "supabase/migrations/1.sql", '"docs/\\340.md"']) {
    assert.equal(moved([path]).length, 1, path);
  }
});

test("documents-only does not excuse a dirty tree, or a tree git cannot describe", () => {
  assert.match(moved(BACKLOG, " M docs/backlog.md")[0], /no longer clean/);
  assert.match(moved(BACKLOG, null)[0], /could not say whether/);
});

test("a classifier that throws, answers nothing, or is missing, refuses", () => {
  const boom = checkoutChangedProblems({ approvedHead: HEAD, head: OTHER, dirty: "", pathsMoved: () => { throw new Error("bad object"); } });
  assert.match(boom[0], /could not be read \(bad object\)/);
  assert.equal(moved([]).length, 1);
  assert.equal(moved(null).length, 1);
  assert.equal(checkoutChangedProblems({ approvedHead: HEAD, head: OTHER, dirty: "" }).length, 1);
});

test("an unreadable HEAD keeps its own message even with a classifier that would allow", () => {
  const problems = checkoutChangedProblems({ approvedHead: HEAD, head: "", dirty: "", pathsMoved: () => BACKLOG });
  assert.equal(problems.length, 1);
  assert.doesNotMatch(problems[0], /moved/);
});

test("against a real repository: merge of backlog passes; code, code-then-revert, rename and reset refuse", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "checkout-guard-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=none", "-c", "commit.gpgsign=false", ...a], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const commit = (path, text) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), text);
    git("add", "-A");
    git("commit", "-m", path);
    return git("rev-parse", "HEAD");
  };
  const check = (approved) => checkoutChangedProblems({ approvedHead: approved, head: git("rev-parse", "HEAD"), dirty: git("status", "--porcelain"), pathsMoved: (a, h) => pathsMovedBetween(a, h, cwd) });

  git("init", "-b", "main");
  commit("src/a.js", "export const a = 1;\n");
  git("branch", "backlog");
  const approved = commit("src/b.js", "export const b = 1;\n"); // main is ahead of backlog in CODE
  git("checkout", "backlog");
  commit("docs/backlog.md", "item\n");
  git("checkout", "main");
  git("merge", "--no-ff", "backlog", "-m", "merge backlog");
  assert.deepEqual(check(approved), [], "the 0.55.0 case");

  const beforeCode = git("rev-parse", "HEAD");
  commit("src/c.js", "c\n");
  assert.match(check(beforeCode)[0], /src\/c\.js/);
  git("revert", "--no-edit", "HEAD");
  assert.match(check(beforeCode)[0], /src\/c\.js/, "nets to nothing, but the build may have read it");

  const beforeRename = git("rev-parse", "HEAD");
  git("mv", "src/a.js", "docs/a.md");
  git("commit", "-m", "rename");
  assert.match(check(beforeRename)[0], /src\/a\.js/);

  const tip = git("rev-parse", "HEAD");
  git("reset", "--hard", beforeRename);
  assert.match(check(tip)[0], /could not be read/, "not a descendant");
});
