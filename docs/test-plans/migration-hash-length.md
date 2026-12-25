# Feature test plan — migration-hash-length

## Header

| | |
|---|---|
| Feature | The migration runner can compare more than about 630 files with `origin/main` on Windows |
| Backlog item | none — met while cutting `0.61.0`, which it blocks |
| Branch / worktree | `claude/migration-hash-length` @ `C:\Development\Animal_Shelter_migration-hash-length` |
| Dev server | not started — a command-line script |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `e7cce3089` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence — git is given the file list on stdin instead of as arguments
- [x] Files touched — `scripts/apply-migrations.mjs`, `scripts/lib/git-hashes.mjs` (new), `scripts/git-hashes.test.mjs` (new), one decision file, this plan
- [x] Cards affected — none; no app code
- [x] Out of scope — what the guard compares and what it refuses, both unchanged

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: not run in full here, because the cut's own gates were running on this PC; CI runs all four on this commit
- [x] `node --test scripts/git-hashes.test.mjs` — 3 pass, 0 fail
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration in this PR

## 4. Functional checks

- [x] The old call reproduced: 638 files, 33,290 characters, `ENAMETOOLONG`; 621 files, 32,380 characters, works
- [x] The new call on the same 638 files returns 638 hashes
- [x] A path git cannot read is an error, not a short list
- [x] The guard itself, driven with one migration altered by a line: refused, naming that one file and no other
- [ ] The production dry run passes the guard — deferred: release manager, from the main checkout after the merge, as this folder holds no production credentials
- [ ] Role access matrix — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen

## 6. Regression

- [x] **Every fault leaves a test.** `scripts/git-hashes.test.mjs`. It fails against the old call on Windows, where the runner is used; CI is Linux, whose limit is higher

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item
- [x] Decision file — `docs/decisions/2026-12-25-migration-hash-by-stdin.md`
- [ ] **Release notes.** — n/a: a command-line script nobody using the app sees
- [x] Commit message says why, not just what

## 8. Pre-production gate

- [ ] The production and UAT applies of `0.61.0` run through it — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | No production or UAT migration could be applied from this PC once the folder passed about 630 files | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-25

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: a command-line script, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass
