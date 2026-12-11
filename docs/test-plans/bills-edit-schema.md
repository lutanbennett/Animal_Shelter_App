# Feature test plan — bills-edit-schema

## Header

| | |
|---|---|
| Feature | Schema half of #bedit: audit triggers, correction_reason, void, duplicate_of and vat_amount on both bill tables |
| Backlog item | `docs/backlog.md` → #bedit (left open; its build task notes the schema landed) |
| Branch / worktree | `claude/bills-edit-schema` @ `C:\Development\Animal_Shelter_bills-edit-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | yes — `0519_bills_audit_void_vat.sql` |
| Tested at SHA | `0bab17bb4` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — attach record_audit() to both bill tables and add the columns the correction path, void and VAT figure need
- [x] Files/areas touched listed — `supabase/migrations/0519_bills_audit_void_vat.sql`, `supabase/harness/0519_bills_audit_void_vat_harness.sql`, `docs/backlog-tasks.json`, a decision file, this plan
- [x] Cards affected identified — none: no code reads the columns and no card is added; admin and the signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — correction action, edit/void screens, the new card, excluding voided rows in the four expense functions, and the #bbase import

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with origin/main
- [x] `node scripts/gates.mjs` closing lines, as printed:

```
=== gates: typecheck exited 0 after 79s
=== gates: lint exited 0 after 139s
=== gates: test exited 0 after 63s
=== gates: build exited 0 after 227s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` (0518), no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — ok
- [x] Applied to **dev** and recorded in `schema_migrations` — status shows 0519 applied, checksums match
- [x] File is re-runnable (`if not exists` / `drop … if exists` / `create or replace`)
- [x] Existing rows still read correctly — all new columns nullable, constraints hold for null values; apply succeeded over existing rows
- [x] Constraints exercised in a begin/rollback harness (`supabase/harness/0519_bills_audit_void_vat_harness.sql`): insert and correction audited with old/new amount and the reason in new_row; vat above gross refused; an odd part-exempt VAT figure accepted; void without reason refused; self-duplicate refused; re-void and restore refused. Ran on general_bills; utility_bills gets identical DDL from the same loop
- [ ] Down-migration — n/a: purely additive; leaving the nullable columns and triggers in place is safe
- [ ] Production apply plan — pending: release manager applies 0519 to dbkodyyxxhtygxcxmfcu before any deploy of code that reads it (nothing does yet)

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete all exercised — n/a: no UI surface; harness covers the database side
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no UI surface; database refusals proved in the harness
- [ ] Boundary cases checked — n/a: covered by the harness above (vat equal to gross not separately asserted)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | no change | n/a |

- [ ] Every login above tested — n/a: no screen or policy changed
- [ ] A login that should not have access is blocked server-side — n/a: RLS on the bill tables is unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no code reads the new columns; the build passed
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: #bedit stays open; its build task notes the schema landed
- [x] Non-obvious design choices in docs/decisions/2026-12-11-bills-audit-void-vat-schema.md
- [ ] README.md still accurate — n/a: nothing user-facing changed
- [ ] **Release notes.** n/a: schema only; no shelter user or Admin would notice anything
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured — the 74 of 82 figure is the planner's from the brief and is cited as such; harness results were run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding assertions — n/a: no banding change
- [ ] Evidence pasted is the tool's unedited output — n/a: gates and harness output quoted as printed
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] deploy line read, ref matches production — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var in production — n/a: none added

### Migration ordering

- [ ] Both a migration and code that reads it? — n/a: no code reads the columns yet
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive migration backup — n/a: additive nullable columns and triggers only
- [ ] Apply plan stated — deferred: release manager applies 0519 to production; order does not matter as nothing reads it

### Rollback

- [ ] Rollback position — n/a: additive schema is safe to leave in place; no migration revert needed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | none | harness first failed on a missing shelter_id in my own test insert | fixed in the harness |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, so nothing is being signed for

Manual verification by: n/a: no UI surface, nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: release time
