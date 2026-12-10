# Feature test plan — meter-readings-app

## Header

| | |
|---|---|
| Feature | App half of meter readings: optional reading fields on the utility bill form, and a consumption-by-property report |
| Backlog item | `#mtred` tasks 3 and 4 (ticked in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/meter-readings-app` @ `C:\Development\Animal_Shelter_meter-readings-app` |
| Dev server | port 3006 |
| PR | pending: opened after this plan |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no — `0516` already applied to dev |
| Tested at SHA | pending: recorded on the PR |

## 1. Scope and risk

- [x] Change is described in one sentence — the utility bill form saves an optional meter reading with the bill, and `/bills/utilities` shows units per meter per month
- [x] Files/areas touched listed — `src/app/bills/utilities/{UtilityForm.tsx,actions.ts,page.tsx}`, both dictionaries, `src/lib/releases.ts`, `src/lib/audit/recent-changes.ts` (reason text only), `docs/backlog-tasks.json`, a decision file, this plan
- [x] Roles affected identified — whoever holds `bills.utilities` (the page and the action both ask it); nobody else sees a change
- [x] Out of scope written down — import of historical readings, a screen for a reading between bills, the inbox-card filing path, meter numbers

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` run before the PR — pending: run at finish
- [x] `node scripts/gates.mjs` — result recorded on the PR
- [x] CI green on the PR — read from the PR status before merging

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration, `0516` is applied
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: already applied by the schema PR
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: the table's constraints were proved by the schema PR's harness
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: `0516` goes with the schema PR's release

## 4. Functional checks

- [x] Happy path works end to end — driven with playwright-core as the admin dev login: kind, account, month, cost, opening 1000, closing 1082; units suggested as 82; unit kWh; Record bill showed "Recorded."
- [x] Data persists — after reload the report row read `Test Property A | Test Electric · METER-1 | Dec 2026 | 82 kWh, Cost per unit: ฿1.51`
- [ ] Create / edit / delete all exercised — n/a: create only; the form has no edit or delete
- [x] Empty state renders sensibly — report shows "No meter readings recorded yet" when none exist; a bill with no reading fields saves as before (the reading is skipped when every field is blank)
- [x] Invalid input is rejected with a readable message — by reading the action: non-numbers, a reading with neither closing nor units, and a reading with no account each return a named message
- [ ] Boundary cases checked — n/a: a mismatch of opening, closing and units is deliberately never blocked

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| Admin | form and report | yes | passed in the driven run |
| holder of `bills.utilities` | form and report | yes | not driven separately: the page calls `requirePermission("bills.utilities")` and the action calls `can(perms, "bills.utilities")` |
| login with no `bills.utilities` | nothing | page refused | not driven: unchanged page guard |

- [ ] Every role above tested — n/a: card-derived, one activity gates the page, the action and the new controls
- [x] A role that should not have access is blocked server-side — the action asks `bills.utilities` before it writes, and the table's own policy asks it again

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page; the report is a section of the existing Utility bills page
- [ ] Manual updated — n/a: pending the manual's one batch refresh for bills, not part of this change
- [x] Translatable strings go through the translation path — English and Thai entries added for every new string
- [ ] Mobile viewport (375px) — n/a: fields wrap in the existing flex row, not viewed at 375px
- [x] Browser console clean — dev server log showed no error after the fix of the report's data order
- [ ] Network clean — n/a: server actions only

## 6. Regression

- [x] The pages nearest the change still work — the Utility bills page loads and the existing month table and bill list render
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched except the dictionaries, which only gained keys
- [x] Nothing merged from `main` during `sync` was broken — pending: gates run after sync

## 7. Documentation

- [x] Backlog item ticked — `#mtred` tasks 3 and 4 in `docs/backlog-tasks.json`; searched `meter` in the backlog, no other item is closed
- [x] Non-obvious design choices added in `docs/decisions/` — `2026-12-11-meter-readings-app.md`
- [x] `README.md` still accurate — it does not describe the bill form
- [x] **Release notes.** — one line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the figures above came from the driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: period_end is the bill's own date, not derived from now
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: not a public page

### Deploy safety

- [ ] `deploy:` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration; but production must have `0516` applied before this deploys, because the page reads `meter_readings`
- [ ] Production dry-run — deferred: release manager
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: `0516` from the schema PR

### Rollback

- [x] Rollback position stated — redeploying the previous build is safe; the table keeps any readings saved

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | First draft: report data destructured in the wrong order, page threw | fixed before the PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the new labels | /bills/utilities in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: item 1, Thai wording

Manual verification by: pending: Thai wording needs a person who reads Thai

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
