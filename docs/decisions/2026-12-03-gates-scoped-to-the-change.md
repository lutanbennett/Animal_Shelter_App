# `gates.mjs` skips the gates a change cannot affect (`#gtsco`)

**2026-12-03.** Lutan, after watching an XS stream pay the full gate cost: *"I think we need to
investigate how we can make it more efficient."* PR #2049 changed a `timeout-minutes` line and one
`.mjs` script, then compiled 190 pages locally.

## What is skipped, and when

The local run (`node scripts/gates.mjs`) now asks `scripts/check-docs-only.mjs` (extended, not
duplicated) what changed: committed since the merge base with `origin/main`, plus uncommitted and
untracked files. **CI is untouched** and still runs exactly what it ran.

| The diff is | typecheck | lint | test | build |
|---|---|---|---|---|
| documents only (`docs/`, root `*.md`) | skipped | skipped | skipped | skipped |
| documents, `.github/`, `.githooks/`, `.claude/`, top-level `scripts/*.mjs`, `scripts/pi/*` | skipped unless a `.ts/.tsx/.mts` file is in it | runs | runs | skipped |
| anything else (`src/`, `scripts/lib/`, `worker/`, `supabase/`, config, `package*.json`, unknown) | runs | runs | runs | runs |
| the diff cannot be read, or is empty | runs | runs | runs | runs |

Why those lines: the docs-only row is CI's own rule (its `check` job skips a docs-only diff).
`src/` imports only `scripts/lib/*` and `worker/product-admins.mjs` from outside itself, so a
top-level script cannot reach `next build`; `scripts/lib/` is therefore treated as build-affecting.
Lint and test stay on for any code change because lint's tail is a run of repo-wide checks that read
migrations, scripts and docs, and the tests cover `scripts/*.test.mjs`. Unknown paths err towards
running, as `check-docs-only.mjs` always has.

## How a skip is shown

`=== gates: build SKIPPED — <reason> (--all forces it)` where the gate would have run, and
`build=skipped` on the summary line, so the line quoted into a test plan reads
`gates: typecheck=skipped lint=0 test=0 build=skipped`. A skip is never `0`. Skipped gates do not
count as failures. `--all` (in `--help`) runs all four.

## Not done

`lint` is 299 s of the 722 s; that is `#lntgt`, reported not changed. Concurrency is not the lever
(one build uses ~2.9 of 4 cores).

## Measurements

See the PR body and `docs/test-plans/gates-scope-to-change.md` (figures per commit; **machine load was NOT logged** during the runs, spot reading 85% CPU, so the figures are indicative only, not clean readings; the 1385 s to 420 s comparison is not a measured saving).
