# A documents-only move of `main` no longer refuses a deploy

**2026-12-09, `#dprac`.** The re-check added on 2026-12-06 refused on any moved `HEAD`. On 2026-12-08 the
daily `git merge backlog` into the shared checkout refused two of the three presses for `0.55.0`.

## The rule

A moved `HEAD` is let through only when **all** of these hold: the new commit descends from the cleared one,
the tree is clean, and every path that changed is markdown under `docs/` or at the root, or is
`docs/backlog-names.json`. Anything else, including any failure to read git, is still a refusal.

## Why stricter than CI's `docs-only`

`isDocPath` is imported from `scripts/check-docs-only.mjs`, so "a document" is defined once. The deploy
narrows it, because the stakes differ: CI uses it to skip checks, the deploy to ship a bundle. CI counts
everything under `docs/`; `tsconfig.json` includes every `.ts` in the tree, and a `.json` can be imported.
Nothing the build reads today is under `docs/`, and the narrowing keeps that from having to stay true.

## Every step, not only the net diff

A code commit reverted during the build leaves no net difference, yet the bundler may have read it. So the
paths are the net diff **plus** each first-parent step from the cleared commit. First-parent, because a
merge of `backlog` compared with its other parent would list all of `main`'s code and refuse the very case
this is for. Renames are off, so a source file moved into `docs/` still shows its old path.

## Also changed

`git status` failing during the re-check used to read as a clean tree. It is now a refusal.

## The other side: `scripts/guard-deploy-in-flight.mjs`

Run before moving `main`. Exit 1 if a `deploy.mjs` or OpenNext build is running, or if the process list
cannot be read. It never terminates anything. It is not scoped to one checkout, because the release command
uses a relative path. `--plan` runs are ignored. `/plan-day` wires it in a separate change.
