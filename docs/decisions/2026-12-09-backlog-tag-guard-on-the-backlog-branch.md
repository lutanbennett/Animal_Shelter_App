# The backlog tag guard now runs in the pre-commit hook, so the `backlog` branch is covered

**Date:** 2026-12-09 · **Stream:** `claude/lutan-tag-proof` · **No backlog item**, second half of
`2026-12-01-backlog-tag-guard.md`.

## Why

Lutan, 2026-12-09: *"that's number 10 backlog item in the last 24 hours that was listed as mine and later found not to be."*
The 2026-12-01 guard blocks in CI, but only on a pull request. Edits made on the `backlog` branch reach `main` by
`git merge backlog` with no PR, so the guard never saw them (`#plsso`, `#wsadd`).

## What changed (and nothing else)

- `check-backlog-tags.mjs --staged` compares **HEAD's** `docs/backlog.md` with the **staged** copy (`git show :docs/backlog.md`,
  the shape the other four backlog checks use). It exits **3** on a finding, which is what the hook reads; exit 1 stays a crash.
  No network, no `gh`. Bare and `--base` modes are untouched, and so is the rule table.
- `.githooks/pre-commit` gained `check_backlog_tags`, last in the chain, same shape as the others: fast path when
  `docs/backlog.md` is not staged, fails open on no node / no script / crash, fails closed only on exit 3.
- `scripts/check-backlog-tags.test.mjs` gained a real-git test of `--staged` in a throwaway repo (fail 3, then pass 0).

## Proof on real history

Each commit was replayed as a staged edit: detached checkout of its parent, its `docs/backlog.md` staged, `--staged` run.

- `cccff0707` (`#plsso`): **fails**, names `#plsso`. This is the case CI could not see.
- `9d5e2a2d7`, `7bdf570f3`: pass (no open item changed under an unchanged tag).
- `d97b4d038` (`#8dfud`): **passes, and cannot fail.** The brief expected a failure. The item lines it changed carry no
  `waiting:` tag in that commit (it predates the tag requirement), so there is no tag to have left behind. The stale wording
  is real, but this rule judges tags, not prose.

## Does it cry wolf on the `backlog` branch?

The last **40** non-merge `backlog`-branch commits touching `docs/backlog.md`: **24 would have failed, 16 passed.** That is far
higher than the 9 of 40 PRs measured on 2026-12-01. Failures cluster on a few items touched repeatedly (`#z04wr` 6, `#noscr` 3,
`#bktok` 2, `#qr3dp` 2, `#clmod` 2, and one each on others): progress notes appended to an item under a tag that was probably
still right. The cost of each is one `since:` re-stamp, which is the affirmation the rule asks for. **Not tuned.** If 60% is too
noisy for Lutan's routine backlog edits, that is his call (for instance allowing an appended-note-only edit), not something
this stream softened.

## Caveat

A commit made with `--no-verify`, or a worktree whose hook path is not `.githooks`, bypasses the hook. CI still covers PRs.
