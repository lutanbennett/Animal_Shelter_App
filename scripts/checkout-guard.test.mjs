import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkoutChangedProblems } from "./lib/checkout-guard.mjs";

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
  const upload = src.indexOf("wrangler(deployArgs);");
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
