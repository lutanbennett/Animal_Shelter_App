// Which folders belong to the desktop app rather than to one of our streams.
//
// Its own module so it can be tested: scripts/worktree.mjs runs its CLI at load, so a test
// cannot import it. Used by worktree.mjs (worktrees(), husks()) and described in
// .claude/skills/clean-streams/SKILL.md step 1b.

/** A folder name ending in this holds the app's spare checkouts; it is never itself a checkout. */
const HOLDER_SUFFIX = "-worktrees";

/**
 * Is `dir` one of the desktop app's own spare checkouts rather than one of our streams?
 *
 * THE APP USES TWO LOCATIONS, SIDE BY SIDE, and neither replaced the other — measured 2026-12-10,
 * not assumed. `docs/test-plans/check-harness-crashes.md` records one under
 * `<repo>/.claude/worktrees/<name>`; `docs/test-plans/alert-test-relay.md` (19 Oct) and four
 * others record one under the sibling `<repo>-worktrees/<name>`. The dates overlap, so this must
 * never be "tidied" down to a single path.
 *
 * Matching only the first is what let an app-cut worktree show in `worktree.mjs list` as if it
 * were a stream, with `(detached)` where a branch should be (seen 2026-12-10: 3.0 GB, its PR
 * merged a fortnight earlier).
 *
 * The test is the CONTAINING folder, never the leaf. A stream lives at
 * `<development root>/Animal_Shelter_<feature>`, whose containing folder is the development root,
 * so no stream can match however its feature is named — `Animal_Shelter_tidy-worktrees` included.
 */
export function isSpareCheckout(dir) {
  const parts = String(dir).split(/[/\\]+/).filter(Boolean);
  const holder = parts[parts.length - 2];
  if (!holder) return false;
  // <repo>/.claude/worktrees/<name>
  if (holder === "worktrees" && parts[parts.length - 3] === ".claude") return true;
  // <repo>-worktrees/<name>
  return holder.endsWith(HOLDER_SUFFIX);
}

/**
 * Is this sibling folder the app's holder folder rather than a husk of ours?
 *
 * `Animal_Shelter_App-worktrees` begins with the stream prefix, holds no `.git` and is no
 * registered worktree, so it met every condition the husk scan tested — and husks are proposed
 * for deletion, so with a live app-cut session inside it one confirmation would have deleted that
 * session's folder. It was empty when this was found (2026-12-10), which is the only reason it
 * cost nothing. The holder folder is never removed; the thing to clear is a worktree inside it.
 */
export function isSpareHolder(name) {
  return String(name).endsWith(HOLDER_SUFFIX);
}
