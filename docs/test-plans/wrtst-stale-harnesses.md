# Feature test plan — wrtst-stale-harnesses

## Header

| | |
|---|---|
| Feature | `#wrtst` t6: the 14 UNDIAGNOSED SQL harnesses told apart; 12 restated and passing, 2 reported as one real fault |
| Backlog item | `docs/backlog.md` → **THE TESTS POINT AT THE WRONG HALF OF THE SYSTEM** (t6 was its last open task; item ticked) |
| Branch / worktree | `claude/wrtst-stale-harnesses` @ `C:\Development\Animal_Shelter_wrtst-stale-harnesses` |
| Dev server | not started: no UI surface |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | `baffc2c34` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: each of the 14 harnesses is restated, retired in part, or reported as a real fault
- [x] Files/areas touched listed: `supabase/harness/*.sql` (13 files), `supabase/harness/STALE.json`, `docs/decisions/2026-12-23-stale-harnesses-diagnosed.md`, `docs/backlog.md`, `docs/backlog-tasks.json`, `docs/backlog-names.json`, this plan
- [ ] Cards affected identified — n/a: no code or schema changed; harness files only
- [x] Out of scope: fixing the real fault (a migration; none this batch) and six other failing harnesses not on `STALE.json`, both named in the PR for the planner

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: `origin/main` merged in, already up to date
- [x] `node scripts/gates.mjs` ends with the four-gate line; run output pasted below

```
=== gates: typecheck exited 0 after 144s
=== gates: lint exited 0 after 173s
=== gates: test exited 0 after 92s
=== gates: build exited 0 after 205s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [x] Constraints and defaults exercised against real rows in a `begin … rollback` harness: that is the whole change. Each of the 12 restated harnesses was run against the test database and ended on its own HARNESS OK/PASS message; the two real-fault harnesses end on `REAL FAULT: …`
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path — n/a: no UI surface
- [ ] Data persists — n/a: no UI surface; every harness rolls back
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a | n/a: no access rule changed |
| signed out | n/a | n/a | n/a: no access rule changed |

- [ ] Every login above tested — n/a: no access rule changed; the restated 0335, platform_content and trial_sample_rows harnesses do exercise anon and card-less logins
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work: no page involved; the full `run-harnesses.mjs` was run (65 ok before, 77 ok after, 6 unrelated failures unchanged)
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [ ] **Every fault leaves a test** — n/a: the fault found (creation does not seed) is only reported here; its harnesses `seed_new_shelter.sql` and `product_admin_setup_state.sql` already fail on it and stay on `STALE.json` until the fix
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (and its finished story removed from the tasks and names files)
- [x] Design choices in `docs/decisions/2026-12-23-stale-harnesses-diagnosed.md`
- [x] `README.md` still accurate: it does not describe harness state
- [ ] **Release notes.** — n/a: nobody using the shelter, Admin or product administrator would notice a harness file change
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured: every error before is from a run against the test database, and the 0421 cause was read from the migrations

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here derives a date
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — n/a: nothing public changed

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: harness files only; revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | `product_admin_create_shelter` no longer seeds a new shelter (0421 dropped the call 0419 added) | deferred to backlog: for the planner to file; needs a migration |
| 2 | low | Six harnesses fail that are not on `STALE.json` (0512_views_expose_labels, 0586_held_bill_photos, mulng_t8_languages, organisation_clinic_switch, rvhub_waiting_counts, translation_counts) | deferred to backlog: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none: no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person: empty

Manual verification by: n/a: no UI surface, harness files only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: no deploy step

Result: pass

Release manager acknowledgement: n/a: not yet released
