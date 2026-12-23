# Feature test plan — whopd-schema

## Header

| | |
|---|---|
| Feature | Schema half of #whopd: "Can pay for things" on sign-ins and contacts, "I paid" on a waiting receipt |
| Backlog item | `docs/backlog.md` → THE "WHO PAID" LIST ON A BILL (t1 ticked; t2-t4 left open, unblocked) |
| Branch / worktree | `claude/whopd-schema` @ `C:\Development\Animal_Shelter_whopd-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | yes — `0615_can_pay_for_things.sql` |
| Tested at SHA | `9a86ad978` |

## 1. Scope and risk

- [x] Change is described in one sentence — one setting on sign-ins (new table) and contacts, one "I paid" column on bills_inbox, back-filled with the agreed starting values
- [x] Files/areas touched listed — migration 0615, `docs/decisions/2026-12-23-who-paid-schema.md`, `docs/backlog-tasks.json`, this plan
- [x] Roles affected identified — none: nothing reads the new columns yet; `bill_payees()` is unchanged
- [x] Out of scope written down — `bill_payees()` change and every screen are batch 2's whopd-app

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` run
- [x] `node scripts/gates.mjs` — `gates: typecheck=0 lint=0 test=0 build=0`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number one above `main`'s highest — `check-migration-numbers.mjs` ok, 0615 against 0614 (renumbered from 0613 after main took 0613 and 0614)
- [x] `--status` reviewed before applying — 615 applied, 1 pending
- [x] `--dry-run` reviewed — first run asked for a literal grant on the new table; added; second run ok
- [x] Applied to dev and recorded — `applying 0615_can_pay_for_things.sql … ok`
- [x] File is re-runnable — every statement is if-not-exists / drop-if-exists / on conflict do nothing
- [x] Existing rows still read correctly — additive columns with defaults; no view or function touched
- [x] Back-fill read back on dev: login_pay_settings 7 on / 251 off (all 251 off have no Google identity); contacts 3 on of 30, matching 3 open Foster carers; 0 contacts named on a bill on dev
- [x] Down-migration stated — in the file header (drop table, drop two columns)
- [x] Production apply plan — 0615 with the next release; no code reads it yet. Back-fill on production should be re-read after apply

## 4. Functional checks

- [ ] Happy path — n/a: no UI surface, no code reads these columns yet
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: no UI input
- [ ] Boundary cases — n/a: no UI surface

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | login_pay_settings | write only with bills.all or Admin | n/a — policy written, no screen to drive |

- [ ] Every role tested — n/a: no UI surface; policy uses has_permission()/is_admin() only
- [ ] Blocked server-side — n/a: no UI surface; anon has no grant

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] Pages nearest the change still work — build gate compiles every reader of bills_inbox and contacts; only columns were added
- [ ] Shared file checked from a second page — n/a: no app file touched
- [x] Nothing merged from main during sync broken by this branch — gates ran after sync

## 7. Documentation

- [x] Backlog item ticked — #whopd t1 done, blockedBy removed from t2-t4
- [x] Decision file added — 2026-12-23-who-paid-schema.md
- [x] README still accurate
- [ ] **Release notes.** n/a: nobody would notice; no screen reads the new columns and the worker change only lists a new table as not copied to UAT
- [x] Commit messages say why
- [x] Claims were measured — back-fill counts read from dev after applying

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date apart from current_date in the live-staff test copied from 0553
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — n/a: public site reads none of this

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [x] Migration and code that reads it in one PR? — no; `-- consumer: none`; whopd-app reads it after
- [ ] Production dry-run — deferred: release manager
- [ ] Production backup — n/a: additive only
- [x] Apply plan stated — with the next release, before whopd-app deploys

### Rollback

- [x] Rollback position — older code ignores the new columns and table

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | dry-run wanted a literal grant on the new table | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [x] The manual list is empty — no UI surface

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
