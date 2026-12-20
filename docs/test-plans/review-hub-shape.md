# Feature test plan

## Header

| | |
|---|---|
| Feature | Review hub shape: the design, one counts-only function proved on dev (design only, no migration file, nothing under `src/`) |
| Backlog item | `docs/backlog.md` → `#rvhub` t1 |
| Branch / worktree | `claude/review-hub-shape` @ `C:\Development\Animal_Shelter_review-hub-shape` |
| Dev server | not started: no application code changed |
| PR | pending: opened after this plan |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no (a harness under `supabase/harness/`, rolled back; the SQL is written out in the decision file for the next batch) |
| Tested at SHA | d55b7fb6c |

## 1. Scope and risk

- [x] Change is described in one sentence: a decision file fixing the shape of the review hub (one counts-only function, a card of its own, twelve tiles), with a dev-only harness that proves its counts against each queue's own screen, and task corrections for `#rvhub`
- [x] Files touched: `docs/decisions/2026-12-20-review-hub-shape.md`, `supabase/harness/rvhub_waiting_counts_harness.sql`, `docs/backlog-tasks.json`, this plan. No `src/`, no migration, no `worker/`
- [x] Cards affected: none change behaviour today; the design adds one card, `review_hub` (activity `hub.waiting`), in a later PR. Admin and the signed-out public are unaffected
- [x] Out of scope: building the hub, any migration, `#dhlth`, the Files page, files on forms, editing `CLAUDE.md` (the building PR adds the exception sentence)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly (printed "Already up to date.")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
=== gates: typecheck exited 0 after 89s
=== gates: lint exited 0 after 157s
=== gates: test exited 0 after 84s
=== gates: build exited 0 after 203s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration file in this PR; the next batch writes it
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration file in this PR
- [ ] `--dry-run` reviewed — n/a: no migration file in this PR
- [ ] Applied to dev and recorded — n/a: nothing was applied; everything ran inside begin and rollback
- [ ] File is re-runnable — n/a: no migration file; the SQL in the decision file uses create or replace and on conflict
- [x] Existing rows still read correctly (checked against real dev data): the function was run against the real dev shelter and each count compared with its own screen's query
- [x] Constraints and defaults exercised against real rows in a begin and rollback harness: `supabase/harness/rvhub_waiting_counts_harness.sql` asserts, as a real login with shelter header, that every queue rule equals its screen's number, that a login holding only the hub card gets the same 20 rows while reading 0 rows directly from the queue tables, that another shelter, a login with no role and a login holding a queue card but not the hub card get none, that anon is refused (42501), and that the result columns are exactly queue and waiting
- [ ] Down-migration written — n/a: no migration; the decision file states how to undo
- [ ] Production apply plan stated — n/a: no migration in this PR

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads the design yet
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: the harness seeds one row in four queues so no rule only ever counts zero

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | n/a: no code changed |
| exactly `hub.waiting` (in the harness) | waiting_counts() | 20 rows, queue tables read 0 | as expected |
| `photos.approve` without `hub.waiting` (in the harness) | waiting_counts() | 0 rows | as expected |
| signed out (anon, in the harness) | waiting_counts() | refused | refused 42501 |

- [x] Every login above tested (in the harness)
- [x] A login that should not have access is blocked server-side (the direct reads and text_review_queue() refused for the hub-card-only login)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: the Thai wording is drafted in the decision file for a person to read, nothing added to a dictionary
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: nothing under src/ changed
- [ ] Any shared file touched checked from a second page — n/a: no shared source file touched
- [ ] Every fault leaves a test — n/a: no fault fixed; the harness is the test for the design
- [x] Nothing merged from main during sync was broken by this branch (sync merged nothing)

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#rvhub` is not done; its task t1 is ticked and t2 and t3 corrected in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a decision file: `docs/decisions/2026-12-20-review-hub-shape.md`
- [x] README still accurate (not touched, nothing it describes changed)
- [ ] **Release notes.** n/a: no user or Admin would notice anything, nothing under src/ changed
- [x] Commit messages say why
- [x] Claims in the decision file were measured: counts, timings, grants and refusals come from the harness run, and the three-row label difference was traced to site_content ids shared across shelters

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — n/a: nothing deployable changed
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no threshold or banding
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above and the harness output in the decision file are unedited tool output
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] deploy line read — n/a: no deploy
- [ ] strip-baked-env seen — n/a: no deploy
- [ ] New secret or env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code in one PR — n/a: neither is in this PR
- [ ] production dry-run — n/a: no migration
- [ ] fresh backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: documentation and a rolled-back harness only; reverting the PR is the whole rollback

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The screen's label count is 3 high for the dev shelter (site_content ids shared across shelters), traced in the decision file | deferred to backlog: #lblsh t2, for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A person reads the Thai wording drafted in section 8 of the decision file | docs/decisions/2026-12-20-review-hub-shape.md |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

Manual verification by: pending: a person reads the Thai wording drafted in the decision file

Result: pass
