# The stream finish: fast checks before push, CI that wakes the stream, deploy before PR, release notes per stream

**Date:** 2027-01-02. **Asked by:** Lutan, who added this process stream to plan 43 ("Add it to plan 43"). No backlog item.

## Why

On 2027-01-02 `stkjb-monthly` paid three red CI rounds for checks that run in seconds locally, sat green until nudged,
and deployed to test after merging. Separately, every UI stream edits the one `unreleased` array in
`src/lib/releases.ts`, so any two conflict on sync.

## What changed

1. **`.githooks/pre-push`** runs, on a `claude/*` branch only, the same commands CI runs: `check-hard-coded-security`,
   `check-test-plan --base origin/main` (only once the branch has a plan, so the first commit still pushes),
   `check-backlog-tasks`, `check-migration-numbers --base origin/main`, and eslint on the code files **this push** adds
   (the remote's old sha from stdin; a new branch against `origin/main`). A red refuses the push; the commit stays
   local and shows as unpushed. Fails open with no node or no `origin/main`. **Measured:** 5–9 s when the push carries
   no code files; 33 s and 82 s with six script files, on a PC running three other streams. Full `npm run lint` is
   deliberately not run: it replays the migrations (~3 min) and post-commit pushes after every commit.
2. **Brief block I** (`.claude/skills/plan-day/brief-blocks.md`, pointed at from `SKILL.md`) now carries the finish
   order: gates → test/UAT deploy and its proof → test plan → push → PR → `gh run watch <id> --exit-status` as a
   background command, so CI's end wakes the stream → usage comment → merge. Merge is last; never deploy after.
3. **Release notes, one file per stream:** `src/lib/release-notes/<slug>.json`, a JSON array of notes with the same tags
   as `ReleaseNote` (README in that folder). Until a cut they are unreleased notes everywhere that matters:
   `deploy.mjs`'s release guard counts them (production refuses), `build-content.mjs` shows them on `/releases` and
   the status tile, `check-test-plan.mjs` counts them for the release-notes line and its tag warnings.
   `cut-release.mjs` collects them after the old array, in file-name order, deletes them, and `--verify` checks every
   note against `origin/main`'s array plus its files (a hand-built `--base` file takes the files from `origin/main`).
   Logic in `scripts/lib/release-notes-dir.mjs`, tests in `scripts/release-notes-dir.test.mjs`.

## Choices

- **JSON, not TS, per file:** `check-test-plan` reads the base side as a git blob and cannot import it; JSON parses
  cleanly there and in the Worker-free scripts. The old array is kept, not migrated, so its entries stay readable and
  streams mid-flight on the old way still pass.
- **Dev-mode fallback not changed:** `src/lib/content/releases.ts` in `next dev` without built content imports
  `releases.ts` directly, so pending files do not show on dev's `/releases` until a build. Found, not fixed: small, and
  it would need fs in a module that also runs in the Worker.
- **The deferred-notes scan in `cut-release.mjs` takes over 100 s** on this PC (it reads every plan since the ledger's
  commit), so the collector is tested as a function, not by running a full cut. The malformed-file refusal now happens
  before that scan.
