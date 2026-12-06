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

/**
 * Why the checkout is no longer the one the opening guard cleared.
 *
 * `approvedHead` is the commit that guard approved, or null where the environment
 * is unguarded (test) — then there is nothing to re-assert and this says nothing.
 * `head` and `dirty` are read again immediately before the upload.
 *
 * Returns the problems, empty when the checkout is unchanged. An unreadable `head`
 * is a problem in its own words, not a false "HEAD moved": the two have different
 * causes and different fixes, and being told the wrong one costs an operator the
 * ten minutes they just lost.
 */
export function checkoutChangedProblems({ approvedHead, head, dirty }) {
  if (!approvedHead) return [];
  const problems = [];
  if (!head) {
    problems.push("git could not say what HEAD is, so the checkout cannot be shown to be unchanged");
  } else if (head !== approvedHead) {
    problems.push(`HEAD moved: the guard cleared ${approvedHead.slice(0, 12)}, the checkout is now at ${head.slice(0, 12)}`);
  }
  if (dirty) {
    problems.push("the working tree is no longer clean:\n      " + dirty.split("\n").map((l) => l.trim()).filter(Boolean).join("\n      "));
  }
  return problems;
}
