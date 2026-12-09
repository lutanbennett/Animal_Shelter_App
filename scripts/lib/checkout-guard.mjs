// Re-asserting the checkout between the guard and the upload.
//
// scripts/deploy.mjs's opening guard reads a clean, pushed main ONCE, and the
// OpenNext build that follows takes about ten minutes. That window FAILS OPEN:
// nothing looks again, so a commit or a merge landing mid-build changes the tree
// under the bundle that is about to be uploaded, and the deploy ships something
// no guard ever cleared.
//
// It is not hypothetical. The main checkout is shared — the backlog chat merges
// `backlog` into `main` in it every few minutes — and on 2026-12-06 the NARROWER
// race (the ~9 seconds between that merge and the push hook) refused a production
// deploy outright. That one fails CLOSED, which is why anyone noticed it. This is
// the same cause with the dangerous polarity.
//
// Why `--ref <sha>` is not already this check: it is optional, it is compared only
// when given, and a mismatch only WARNS (deploy.mjs's own comment records a 0.42.0
// test deploy that "took no ref and built the wrong one"). The plain command every
// production release actually runs passes no ref, so nothing is compared at all.
//
// Separate from release-guards.mjs on purpose: that file is shared with the Pi's
// guard-release.mjs, which has no business knowing about the deploy machine's git
// state (docs/decisions/2026-11-08-guard-release-asserts.md).
//
// docs/decisions/2026-12-06-deploy-rechecks-the-checkout-before-upload.md
//
// The one move that is tolerated is a documents-only one, because the daily
// `git merge backlog` into the shared checkout refused two of the three presses
// for 0.55.0 (docs/decisions/2026-12-09-deploy-tolerates-a-docs-only-move.md).

import { execFileSync } from "node:child_process";
import { isDocPath } from "../check-docs-only.mjs";

/**
 * A path that may move under a build without changing what ships. CI's rule for
 * "a document", NARROWED: that one decides whether to skip checks, this one
 * whether a bundle ships. A .ts or imported .json under docs/ is a document to CI
 * but could be a build input, so only markdown and the backlog's names file pass.
 */
export function cannotMoveTheBuild(path) {
  return isDocPath(path) && (path.endsWith(".md") || path === "docs/backlog-names.json");
}

/**
 * Every path that changed on the way from `approved` to `head`. Not just the net
 * diff: a code commit reverted mid-build nets to nothing, yet the bundler may
 * have read it. Throws when git cannot answer, or when `head` does not descend
 * from `approved` (a reset or a branch switch is not a fold-in).
 */
export function pathsMovedBetween(approved, head, cwd = process.cwd()) {
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
  git("merge-base", "--is-ancestor", approved, head); // exits non-zero, so throws, when it is not
  // --no-renames: a source file moved into docs/ must still show its old path.
  const net = git("diff", "--name-only", "--no-renames", "-z", approved, head);
  // first-parent: the states this checkout's branch went through, each against the one before.
  const steps = git("log", "--first-parent", "--diff-merges=first-parent", "--no-renames", "--name-only", "-z", "--format=", `${approved}..${head}`);
  return [...new Set(`${net}\0${steps}`.split("\0").map((p) => p.replace(/^\n+/, "")).filter(Boolean))];
}

/** Why a moved HEAD is still a refusal; null only when every moved path is shown to be harmless. */
function moveProblem(approvedHead, head, pathsMoved) {
  const moved = `HEAD moved: the guard cleared ${approvedHead.slice(0, 12)}, the checkout is now at ${head.slice(0, 12)}`;
  let paths;
  try {
    paths = pathsMoved(approvedHead, head);
  } catch (e) {
    return `${moved}, and what changed could not be read (${String(e.message).split("\n")[0]})`;
  }
  if (!Array.isArray(paths) || paths.length === 0) return `${moved}, and what changed could not be read`;
  const risky = paths.filter((p) => !cannotMoveTheBuild(p));
  if (risky.length === 0) return null;
  const shown = risky.slice(0, 10).join(", ") + (risky.length > 10 ? `, and ${risky.length - 10} more` : "");
  return `${moved}, changing more than documents: ${shown}`;
}

/**
 * Why the checkout is no longer the one the opening guard cleared.
 *
 * `approvedHead` is the commit that guard approved, or null where the environment
 * is unguarded (test) — then there is nothing to re-assert and this says nothing.
 * `head` and `dirty` are read again immediately before the upload. `dirty` is
 * null when git could not say, which is a problem and not a clean tree.
 * `pathsMoved(approved, head)` lists what changed if HEAD moved; without it,
 * or if it throws, any move is refused.
 *
 * Returns the problems, empty when the checkout is unchanged or only documents moved. An unreadable `head`
 * is a problem in its own words, not a false "HEAD moved": the two have different
 * causes and different fixes, and being told the wrong one costs an operator the
 * ten minutes they just lost.
 */
export function checkoutChangedProblems({ approvedHead, head, dirty, pathsMoved }) {
  if (!approvedHead) return [];
  const problems = [];
  if (!head) {
    problems.push("git could not say what HEAD is, so the checkout cannot be shown to be unchanged");
  } else if (head !== approvedHead) {
    const problem = moveProblem(approvedHead, head, pathsMoved);
    if (problem) problems.push(problem);
  }
  if (typeof dirty !== "string") {
    problems.push("git could not say whether the working tree is clean");
  } else if (dirty) {
    problems.push("the working tree is no longer clean:\n      " + dirty.split("\n").map((l) => l.trim()).filter(Boolean).join("\n      "));
  }
  return problems;
}
