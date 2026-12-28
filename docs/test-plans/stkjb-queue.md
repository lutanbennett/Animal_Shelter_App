# Feature test plan

## Header

| | |
|---|---|
| Feature | Calendar safety net: locked and finished visits no longer stick in the queue |
| Backlog item | `docs/backlog.md` → #stkjb t1 |
| Branch / worktree | `claude/stkjb-queue` @ `C:\Development\Animal_Shelter_stkjb-queue` |
| Dev server | not started: no page changed |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | yes, `0653` |
| Tested at SHA | 37ec8ee28 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the deceased lock accepts the sweep's own columns, finished visits are not queued, and a refused save is reported
- [x] Files/areas touched listed: `src/lib/clinics/calendar-sync.ts`, `worker/index.mjs`, `supabase/migrations/0653_calendar_queue_past_locked_visits.sql`, a test, `src/lib/releases.ts`
- [x] Cards affected identified: none changes; no policy, card or role is touched. A login that may edit a visit can now save notes on a deceased animal's visit again, as 0310 intended
- [x] Anything explicitly **out of scope** written down: t2 (dead Drive link check) and t3 (System status warning) of #stkjb are not in this change

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: merged `origin/main`; one conflict in `releases.ts`, resolved by keeping both notes, and the gates below were run after it
- [x] `node scripts/gates.mjs` ends with all four gates `0`

```
=== gates: typecheck exited 0 after 178s
=== gates: lint exited 0 after 209s
=== gates: test exited 0 after 141s
=== gates: build exited 0 after 185s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0652), and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying: the dry run reported 653 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed. The first one failed on the lock itself, which found the `clinic_flag` fault; the second was ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`)
- [x] File is re-runnable (`create or replace`, and an update that matches nothing the second time)
- [x] Existing rows still read correctly: after it, no completed dev visit is pending
- [x] Constraints exercised against real rows: on a deceased animal's dev visit a notes update is accepted and a `reason` update is still refused (`23001`), both rolled back
- [ ] Down-migration written — n/a: it only widens which columns may be written; restoring 0619's and 0207's function bodies reverses it
- [x] Production apply plan stated: `0653` to production at release, before or after the deploy (the old code works with it)

## 4. Functional checks

- [x] Happy path works end to end: real `syncPendingVisits` against dev, Google stubbed. Before: a deceased animal's completed visit stayed pending after `synced: 2, failed: 0`. After: not queued. A deceased animal's past scheduled visit was stamped by the sweep
- [x] Data persists: rows read back after each run
- [ ] Create / edit / delete all exercised — n/a: no form or button changed
- [ ] Empty state renders sensibly — n/a: no page changed
- [x] Invalid input is rejected: with the save refused (stubbed PostgREST 400) the sweep reported `failed: 1, unsaved: 1` and logged the visit id
- [x] Boundary cases checked: completed with no event, past scheduled, a locked record

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | unchanged | unchanged | no page or policy changed |
| signed out | unchanged | unchanged | no page or policy changed |

- [ ] Every login above tested — n/a: no page, policy or card changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe this
- [ ] Translatable strings — n/a: none added to the app
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console clean — n/a: no page changed
- [ ] Network clean — n/a: no page changed

## 6. Regression

- [x] The nearest things still work: the clinics and worker tests (219 passing); the resident's visit list only reads these columns for scheduled visits to come, which are still marked
- [ ] Any shared file touched checked from a second page — n/a: `releases.ts` gained one string
- [x] Every fault leaves a test: `src/lib/clinics/calendar-locked-visits.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch: all four gates re-run on the merged head

## 7. Documentation

- [ ] Backlog item ticked — n/a: t1 is done only when production's waiting count is zero, after the release; its detail says how to read it
- [x] Design choices in `docs/decisions/2026-12-28-calendar-queue-past-locked-visits.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured on dev, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic changed
- [ ] Band and boundary assertions — n/a: no threshold changed
- [ ] Evidence pasted is the tool's own output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production target line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration before code that reads it — n/a: the code reads no new column
- [ ] Production dry run of `0653` — deferred: release manager
- [ ] Backup for a destructive migration — n/a: it rewrites only the queue marker and error text of visits with nothing to send
- [x] Apply plan stated: `0653`, production, either side of the deploy
- [ ] Rollback position stated — deferred: release manager; a code rollback is safe with 0653 left in place
- [ ] After the release, `node scripts/check-production.mjs calendar-pending` says no vet visit is waiting, then t1 is ticked — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Since 0564, notes on a deceased animal's vet visit could not be saved (`clinic_flag`) | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty — n/a: nothing on screen changed

Manual verification by: n/a: nothing on screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the production release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending: the next release
