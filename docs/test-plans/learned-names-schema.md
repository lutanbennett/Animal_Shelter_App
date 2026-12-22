# Feature test plan: learned names schema

## Header

| | |
|---|---|
| Feature | Remembered names, schema half: resident_names, stock_item_names, learned_name_key(), remembered_names view (#lrnnm t2, migration 0602) |
| Backlog item | `docs/backlog.md` → #lrnnm |
| Branch / worktree | `claude/learned-names-schema` @ `C:\Development\Animal_Shelter_learned-names-schema` |
| Dev server | `http://localhost:3009` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-22 |
| Carries a migration? | yes |
| Tested at SHA | ccf094308 |

## 1. Scope and risk

- [x] Two per-shelter tables, the tidy function and a list view, copying supplier_payees; nothing reads them yet
- [x] Touched: `supabase/migrations/0602_learned_names.sql`, `supabase/harness/0602_learned_names_harness.sql`, `worker/uat-refresh-plan.mjs` (two copied tables), decision file, backlog tasks
- [x] No card's behaviour changes: policies ask `resident.record` and `stock.delivery`/`stock.purchasing`, which already govern those records; Admin by the existing bypass; anon granted nothing
- [x] Out of scope: any screen or action reading the tables (t4), merge re-pointing, the TypeScript twin of the tidy rule

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in, already up to date
- [x] `node scripts/gates.mjs` closing lines (the first run failed `test` on the UAT refresh coverage check; the plan file was fixed and the gates re-run in full):

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 202s
=== gates: test exited 0 after 192s
=== gates: build exited 0 after 137s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` — 0602 against 0601; the only migration of its batch
- [x] `--status` reviewed — 602 applied, 1 pending before apply
- [x] `--dry-run` reviewed — first run flagged three grant findings (function execute to public/anon, view write grants); fixed, second run ok
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`) — `applying 0602_learned_names.sql … ok`
- [x] File is re-runnable (`if not exists`, `or replace`, `drop … if exists`)
- [x] Existing rows still read correctly — n/a in effect: only new objects; `check-migration-grants.mjs` ok (526 files)
- [x] Constraints exercised in a rollback harness: tidy rule; same tidied name plus record refused for residents and for stock items; same name on another shelter allowed; stock row with no item refused; anon (claims `role=anon`) refused on all three relations; an admin sent to shelter B's header reads none of A's rows through either table or the view. Result `HARNESS OK 0602`
- [x] Down-migration: stated in the file header (drop view, tables, function); additive, not needed to ship
- [x] Production apply plan: `0602_learned_names.sql` on `dbkodyyxxhtygxcxmfcu` with the next release; `-- consumer: none`, nothing breaks if it waits

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads these tables yet
- [ ] Data persists — n/a: no UI surface; asserted in the harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; inserts and refusals exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no UI; database refusals asserted in the harness
- [ ] Boundary cases checked — n/a: no UI; case, spacing, punctuation and zero-width characters asserted in the harness

### Card access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the three relations | reads own shelter only | harness: other-shelter rows read 0 |
| signed out (anon) | nothing | refused | harness: insufficient_privilege on all three |

- [ ] Every login above tested — n/a: the harness covers admin and anon; a login holding exactly one card is not asserted (policies copy the 0573 shape); left to t4 when a screen reads them
- [ ] A login that should not have access is blocked server-side — n/a: anon and other-shelter proven in the harness; no URL surface exists

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — nothing in `src/` changed; the build gate compiles every reader of supplier_payees unchanged
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [ ] Every fault leaves a test — n/a: fixes no fault; the new harness covers the new rules
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing came in

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` (lrnnm t2); t4's blockedBy removed
- [x] Decision file `docs/decisions/2026-12-22-learned-names-schema.md`
- [x] `README.md` still accurate — does not list these tables
- [ ] **Release notes.** — n/a: no user can see anything yet
- [x] Commit messages say why, not just what
- [x] Claims measured: grants findings came from the dry-run, scoping from the harness, gates from the run above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is the tool's actual output — deferred: release manager, for deploy output
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] Migration and the code that reads it in one PR? No: `-- consumer: none`; t4 reads it later
- [ ] `apply-migrations.mjs --env production --dry-run` clean — deferred: release manager
- [ ] Production backup for a destructive migration — n/a: additive only
- [x] Apply plan stated — 0602 on production with the next release

### Rollback

- [x] Rollback position: older code ignores the new objects; dropping them is in the file header

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `check-uat-refresh-coverage` failed: two new tables not in the UAT refresh plan | fixed — both added to COPY_TABLES after their parents |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-22

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface, nothing reads these tables yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
