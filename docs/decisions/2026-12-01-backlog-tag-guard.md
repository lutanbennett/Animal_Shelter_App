# A pull request cannot leave a backlog tag behind its own edit

**Date:** 2026-12-01 · **Stream:** `claude/backlog-tag-guard` · **No backlog item** (a process correction Lutan asked for directly, as with PR #1963).

## Why

On 2026-12-01 Lutan counted six open items tagged `waiting:buildable`; the planner counted two that were. Both were right: on four of
the six, the tag said one thing and the item's own title said another. The streams that rewrote those titles did the right thing
everywhere else, and no brief had ever told a stream to move the tag with the title. Lutan was offered a blocking CI check, a warn-only
heuristic, or both, and **chose the blocking check**, so that he can trust `node scripts/backlog-waiting.mjs` without reading items.

## The rule, as built

`node scripts/check-backlog-tags.mjs [--base <ref>] [--head <ref>]` compares `docs/backlog.md` at the merge-base and at the head, item
by item (by `<!--#id-->`), never by prose. It runs in CI as its own job, `backlog-tags`, on every pull request, and **blocks**
(no `continue-on-error`).

| Shape | Result |
|---|---|
| Open item, line changed, tag byte-identical | **fail**, naming the item |
| Open item, line changed, tag's value changed **or** `since:` re-stamped | pass |
| Item ticked in this PR, tag still on | **notice only** (printed, does not fail) |
| New item | not judged here; `check-backlog-waiting.mjs` already requires its tag |
| Item moved between sections unchanged, or only its tag edited | pass |

**Ticked items: allowed to keep the tag, not enforced.** Two measured reasons. No reader shows a ticked item's tag:
`scripts/backlog-waiting.mjs`, the command Lutan plans from, reads open items only (`openItems()`). And enforcing removal would have failed
**22 of the last 40** backlog-touching PRs for an ordinary tick, which is the "check that cries wolf" `check-stale-titles.mjs` warns
about. The brief block now tells streams to delete the tag when they tick, and the check prints a notice when they do not.

**Re-stamping `since:` is enough (the version Lutan agreed to; not changed).** Requiring the value to change would fail every honest
edit where the tag is still right. Re-stamping is a positive "I looked at this tag", and it was enough to catch both of today's
PR-borne cases, because neither stream touched the tag at all.

## Proof against today's real history

Run against the real merge commits (`--base <merge>^1 --head <merge>^2`):

- **PR #1972** — fails, naming **`#gbfki`** and **`#g5z6q`**. Caught.
- **PR #1971** (`#cjhom`'s tick) — prints the ticked-with-tag notice for **`#cjhom`**. Reported, not failed, per the decision above.
- **`#plsso`** — **would NOT have been caught, and could not be.** The brief attributed it to PR #1968, but #1968 never touched
  `docs/backlog.md`. The retitle was commit `cccff0707` *"Backlog: #plsso retitled…"*, made **on the `backlog` branch** and carried into
  `main` by `Merge branch 'backlog'`. Run directly on that commit (`--base 979bd6e01 --head cccff0707`) the check does fail on `#plsso`;
  CI simply never sees that commit. This is the known limit below, met in practice.
- **`#8dfud`** — its stale wording dates from 2026-11-13 (`d97b4d038`, also a `backlog`-branch commit), not from today's PRs.

So of the four, two came through a PR and both are caught; two came through the `backlog` branch, which no PR check can see.

## Does it cry wolf?

The last **40** merged PRs that changed `docs/backlog.md` (#1908 to #1972): **9 would have failed** (#1909, #1916, #1918, #1923, #1931,
#1932, #1939, #1947, #1972), every one on an open item whose prose changed under an unchanged tag. The other 31, mostly ticks, pass.
The hits are the fault, not noise: #1931 left `#tstrm` at `buildable` under a new title *"Only Lutan's two presses left"*, and #1972 is
today's case. Some others were appended progress notes where `buildable` was probably still right; for those the cost is one
re-stamp, which is the affirmation the rule asks for. Those 9 streams were never told the rule; the brief block now tells them.

## The limit, said out loud (also printed by the check on every run)

**A CI check cannot see an edit made on the `backlog` branch**, which reaches `main` by the daily `git merge backlog` with no PR. Lutan
was told this before he chose. Today it was the larger half (two of four). Not widened here; recorded, as the brief required.

## Bare and `--base`

Both read **committed** content only (uncommitted edits are not seen) and compare merge-base to head. The bare command defaults its base
to `origin/main` (or `origin/$GITHUB_BASE_REF`); CI passes `--base origin/<base branch>`. On a synced branch they agree; on this branch
both print `0 open item(s) changed` and pass.

## Brief template

`.claude/skills/plan-day/brief-blocks.md`, in the block every brief carries, gained three lines: move the tag with any item line you
edit, re-stamp if it is still right, delete it when you tick. (The "something else comes out" cap is written in `SKILL.md` and
applies to that file; it is noted in the PR because the brief asked.)
