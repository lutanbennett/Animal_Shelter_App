# 2026-12-27 — A stream runs the gates once; after a clean sync, CI is the check

**Lutan, 2026-12-27:** *"Some streams appear to be taking a really long time to get through their gates, do we have a problem"*, then *"Yes it's these reruns (sometimes up to 4 reruns) that I'm concerned about"*, and, offered the change below, *"Yes, change it"*.

## What was measured

- No rule told a stream to re-run `gates.mjs` after `worktree.mjs sync`. Streams did it out of caution, each time `main` moved under an open branch.
- Logged gate runs on this PC average about 90 s typecheck, 220 s lint, 120 s test and 260 s build: roughly eleven minutes a run, longer when siblings build at once (build max 746 s).
- `pirdo-readonly` (plan 26) re-ran all four after two syncs, and earlier streams up to four times.

## Decision

Run `gates.mjs` once, on the finished work, before opening the PR. After a **clean** sync that touched **none of the stream's own files**, push and let CI check the new head. Re-run locally only after resolving a conflict by hand, when the merge changed a file the stream changed, or while fixing a red CI.

## Why this loses no protection

CI runs the same four gates on every pushed head, and `CLAUDE.md` already forbids merging until every check is green **on the head commit** (`gh run view … headSha`). A fault the merge brings in shows on that run and blocks the merge exactly as before. What is dropped is a local copy of a check CI makes anyway.

## Where it lives

The finishing-sequence block (I) in `.claude/skills/plan-day/brief-blocks.md`, so every brief carries it from plan 26 batch 3 onwards. Nothing about CI, the gates themselves or merge-on-green changes.
