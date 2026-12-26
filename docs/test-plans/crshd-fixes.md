# Feature test plan

## Header

| | |
|---|---|
| Feature | CR-20 staged sweep pages its reference read; CR-39 Usage counts scoped to the shelter (#crshd t8, t15) |
| Backlog item | `docs/backlog.md` -> #crshd (t8 and t15 ticked; item stays open) |
| Branch / worktree | `claude/crshd-fixes` @ `C:\Development\Animal_Shelter_crshd-fixes` |
| Dev server | not started; proved by unit tests |
| PR | see the PR itself |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | afebe1a3a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the sweep reads every upload row; Usage counts and cache are per shelter.
- [x] Files/areas touched listed: `src/lib/uploads/staged-sweep.ts`, `paged-read.ts`, `src/lib/status/usage.ts`, `signin-count.ts`, tests, release note
- [x] Cards affected identified: none; Admin-only page, no access change
- [x] Out of scope written down: turning the remove switch on (#stgor t2); CR-43 health cache key

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` - merged
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
=== gates: typecheck exited 0 after 55s
=== gates: lint exited 0 after 493s
=== gates: test exited 0 after 163s
=== gates: build exited 0 after 185s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR - n/a: not yet - the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one - n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying - n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed - n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` - n/a: no migration
- [ ] File is re-runnable - n/a: no migration
- [ ] Existing rows still read correctly after the change - n/a: no migration
- [ ] Constraints and defaults exercised against real rows - n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated - n/a: no migration
- [ ] Production apply plan stated for the release manager - n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: unit tests for a waiting upload past row 1,000 and for per-shelter sign-in counts pass
- [ ] Data persists - n/a: reads only
- [ ] Create / edit / delete all exercised - n/a: reads only
- [ ] Empty state renders sensibly - n/a: no layout change
- [ ] Invalid input is rejected with a readable message - n/a: no input
- [ ] Boundary cases checked - n/a: the 1,000-row boundary is the unit test above

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| Admin | `/admin/status` | own shelter's totals | n/a: second-shelter login not driven; pending |

- [ ] Every login above tested - n/a: access untouched
- [ ] A login that should not have access is blocked server-side - n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct - n/a: no nav change
- [ ] Manual updated - n/a: no new behaviour to describe
- [ ] Translatable strings go through the translation path - n/a: no strings added
- [ ] Mobile viewport (375px) - n/a: no UI change
- [ ] Browser console clean - n/a: no page change
- [ ] Network clean - n/a: no page change

## 6. Regression

- [x] The pages nearest the change still work: build and typecheck pass
- [ ] Any shared file touched checked from a second page - n/a: no shared file touched
- [x] Every fault leaves a test: `paged-read.test.mjs`, `signin-count.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked: #crshd t8 and t15 in `docs/backlog-tasks.json`
- [x] Non-obvious design choices recorded: `docs/decisions/2026-12-26-crshd-cr20-cr39.md`
- [ ] `README.md` still accurate - n/a: not described there
- [x] **Release notes.** `unreleased` gained a line for the Usage change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** shelter_id presence read from dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header - deferred: release manager
- [ ] Deployed SHA matches the tested SHA - deferred: release manager

### On the deployed build

- [ ] Deployed to test - n/a: not deployed by this stream
- [ ] Smoke-tested - n/a: not deployed
- [ ] Timezone-sensitive behaviour proved - n/a: no date logic changed
- [ ] Boundary or banding change assertions - n/a: no banding
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge - n/a: no public page

### Deploy safety

- [ ] `deploy: production` line read - deferred: release manager
- [ ] `strip-baked-env` line seen - deferred: release manager
- [ ] Any new secret/env var exists in production - n/a: none added

### Migration ordering

- [ ] Migration and reading code in one PR - n/a: no migration
- [ ] `--env production --dry-run` - n/a: no migration
- [ ] Destructive migration backup - n/a: no migration
- [ ] Apply plan stated - n/a: no migration

### Rollback

- [x] Rollback position stated: redeploy the build before this commit; no database change.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Second-shelter Admin sees only its own totals on System status | dev, `dev-signin.mjs admin --shelter test-shelter-2` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person - pending: second-shelter Admin look

Manual verification by: pending: second-shelter Admin on System status

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR - n/a: the plan is committed in the PR
- [ ] Handed to the production release manager - n/a: not yet released

Result: pass
