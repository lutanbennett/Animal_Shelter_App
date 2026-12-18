# Feature test plan — orgcl-isvet

## Header

| | |
|---|---|
| Feature | `suppliers.is_vet`, a separate "Is a vet" field read by the medicine VAT rule instead of inferring it from the ticked kinds |
| Backlog item | `docs/backlog.md` → `#orgcl` t7 |
| Branch / worktree | `claude/orgcl-isvet` @ `C:\Development\Animal_Shelter_orgcl-isvet` |
| Dev server | not driven (see section 4) |
| PR | see PR |
| Tested by / date | Claude / 2026-12-18 |
| Carries a migration? | yes, 0566 |
| Tested at SHA | e3c3d305b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a supplier has an Is vet field and save_bill() and the bill form read it
- [x] Files/areas touched listed: `supabase/migrations/0566_supplier_is_vet.sql`, `BillForm.tsx`, `form-options.ts`, suppliers actions, table, create form and page, clinics actions, `create.ts`, dictionaries
- [x] Cards affected identified: `suppliers` (the control); `record_bill`/`bills` read the field. Admin unchanged; signed out untouched
- [x] Out of scope written down: the vet-cost report and runbook (orgcl-vetcost), `private.clinics_pre_0564` (t9)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines, from my run:

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 149s
=== gates: test exited 0 after 91s
=== gates: build exited 0 after 75s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on main, no other in-flight branch carries one (`check-migration-numbers.mjs --base origin/main` ok)
- [x] `apply-migrations.mjs --status` reviewed before applying (566 applied, 1 pending)
- [x] `apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to dev and recorded in schema_migrations
- [x] File is re-runnable (`add column if not exists`, `create or replace`, idempotent update)
- [x] Existing rows read correctly: `scripts/check-supplier-is-vet.mjs` on dev: 20 suppliers, 0 marked, 0 differ from the old inference
- [ ] Constraints exercised in a rollback harness — n/a: the one assertion that matters (backfill equals the old inference, supplier by supplier) is that read-only check; save_bill() body is 0553's with one line changed
- [ ] Down-migration — n/a: additive column; leaving it is harmless, and 0553's save_bill() still works without it
- [x] Production apply plan: `apply-migrations.mjs --env production` before the deploy (code reads the column), Lutan's release

## 4. Functional checks

- [ ] Happy path works end to end — pending: the form was not driven in a browser; the save and the read-back are for the release smoke test
- [ ] Data persists — pending: as above
- [ ] Create / edit / delete all exercised — pending: as above
- [ ] Empty state renders sensibly — n/a: a checkbox, no list
- [ ] Invalid input is rejected — n/a: a boolean, no free text
- [ ] Boundary cases checked — n/a: the boundary is the backfill, covered in section 3

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Is a vet box | drawn (canEdit) | not driven |
| exactly `suppliers` | Is a vet box | drawn; save asks suppliers.directory edit | not driven |
| signed out | nothing | refused | not driven |

- [ ] Every login above tested — pending: not driven; the control uses the same `canEdit` as the row's other edit fields and the action asks the same activity
- [ ] A login that should not have access is blocked server-side — n/a: unchanged; `updateSupplier` asks suppliers.directory and the column guard now also covers is_vet

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: one checkbox, no manual topic describes the supplier form fields
- [x] Translatable strings go through the dictionaries (en and th added)
- [ ] Mobile viewport — pending: not looked at
- [ ] Browser console clean — pending: not driven
- [ ] Network clean — pending: not driven

## 6. Regression

- [x] The pages nearest the change: typecheck and build compile the bill form and suppliers pages; 1699 tests pass
- [x] Shared files touched (dictionaries, form-options) checked by the full build
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog task t7 ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-18-supplier-is-vet.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` has a line, tagged to the suppliers card
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: the dev count and equality come from the check script

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no threshold
- [ ] Evidence pasted is the tool's actual output — n/a: section 2 holds the only pasted evidence, unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Both a migration and code that reads it — deferred: yes, so production apply goes BEFORE the deploy
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive migration backup — n/a: additive column and a backfill update
- [ ] Apply plan stated — deferred: 0566 to production before the deploy
- [ ] Rollback position — deferred: release manager; schema is additive and safe to leave

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | New check script used process.exit; lint refused it | fixed (exitWith) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Tick Is a vet on a supplier, save, reload, it stays; a medicine line on a bill from it starts with VAT ticked | /management/suppliers, /bills |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: item 1 above

Manual verification by: pending: item 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after the PR opens
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
