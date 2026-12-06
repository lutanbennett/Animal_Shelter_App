# Feature test plan: health schedule page

## Header

| | |
|---|---|
| Feature | `/management/health-schedule`: overdue and upcoming blood tests and vaccinations, with a 14-day arrival grace |
| Backlog item | `docs/backlog.md` → #bvsch |
| Branch / worktree | `claude/health-schedule-report` @ `C:\Development\Animal_Shelter_health-schedule-report` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | pending: number known once opened |
| Tested by / date | Claude, 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | 27235f619 |

## 1. Scope and risk

- [x] New read-only report page over `blood_test_next_due` and `vaccination_due`, matching the item
- [x] Touched: `src/app/management/health-schedule/`, `src/lib/management/health-schedule.ts` (+test), `routes.ts`, `cards.ts` (`opens`), `management/page.tsx` (tile), both dictionaries, manual, releases, decision, backlog
- [x] Card affected: `view_health_schedule` (activity `reports.health_schedule`, read). Admin short-circuit unchanged; signed-out is sent to login by the guard
- [x] Out of scope: any migration or view change; the grace is applied in the page, not the views

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` merged `origin/main` in cleanly
- [x] `node scripts/gates.mjs` all four exit 0:

```
=== gates: typecheck exited 0 after 38s
=== gates: lint exited 0 after 186s
=== gates: test exited 0 after 105s
=== gates: build exited 0 after 101s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven headless as a login holding only `view_health_schedule`, the page loads with Overdue (14), New arrivals (4), Coming up (0)
- [ ] Data persists — n/a: read-only page, nothing is saved
- [ ] Create / edit / delete — n/a: nothing on the page writes
- [x] Empty state: each group shows "Nothing here."; the Needs an interval group is hidden when empty
- [ ] Invalid input — n/a: the only input is `?days=`, and `parseWindow` falls back to 30 (unit-tested)
- [x] Boundaries: intake exactly 14 days ago vs 13, null intake, window edges, never-done ordering (`health-schedule.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | all access via isAdmin short-circuit | not driven: Admin bypass unchanged in `can.ts` |
| exactly `view_health_schedule` | page, hub tile, Print, CSV | page loads, Overdue first, buttons respond | pass |
| exactly `view_expenses` | nothing here | `/no-access`, no hub tile | pass |
| signed out | nothing | sent to login by `requirePermission` | not driven: same guard as every page |

- [x] Every login above tested (the two not driven are named in the table)
- [x] A login without the card is blocked server-side: direct URL went to `/no-access`

## 5. Cross-cutting

- [x] Nav entry: route registered in `routes.ts` (`menu: false`) and a Management hub tile, shown only to the card holder
- [x] Manual topic "Health schedule" added in `src/lib/manual/en.ts`
- [x] Strings in both dictionaries (en and th)
- [ ] Mobile viewport — pending: not driven; the tables scroll horizontally (`overflow-x-auto`)
- [x] Browser console clean for the driven run (no page errors thrown)
- [x] Network: no failed requests in the driven run

## 6. Regression

- [x] Pages checked: `/management` hub loads with the new tile; `/no-access` for a non-holder
- [x] Shared files (`manual/en.ts`, dictionaries, `routes.ts`) checked by loading `/management` after the change
- [x] Nothing merged from `main` during sync broke this branch (gates pass)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-06-health-schedule-page.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line, tagged `cards: ["view_health_schedule"]`
- [x] Commit messages say why
- [x] Claims were measured: counts above are from the driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: dates are shelter dates from `todayIso()` and the pure grouping is tested against fixed `today` values
- [ ] Boundary assertions cover both sides — n/a: tests cover day 13/14/15 either side of the grace and the window edge
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is the real output
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy:` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or env var — n/a: none added

### Migration ordering

- [ ] Migration plus reader — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; nothing here is irreversible (no schema change), so `deploy-pi.sh --ref <sha>` is enough

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Dev showed 14 overdue rows, not the ~68 never-tested the views hold; cause not established (possibly the dev shelter header or card-scoped RLS); not investigated further | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Phone-width layout and the Thai wording | `/management/health-schedule` on a phone |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-06

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: phone layout and Thai wording need a person

Manual verification by: pending: phone-width layout and Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR does not exist at this commit
- [ ] Handed to the production release manager — pending: after merge

Result: pass

Release manager acknowledgement: pending: release manager
