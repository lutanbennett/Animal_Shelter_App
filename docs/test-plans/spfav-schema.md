# Feature test plan

## Header

| | |
|---|---|
| Feature | Shelter-wide favourite mark on a supplier, and deleting an unused supplier (database half) |
| Backlog item | `docs/backlog.md` → `#spfav` t1 |
| Branch / worktree | `claude/spfav-schema` @ `C:\Development\Animal_Shelter_spfav-schema` |
| Dev server | not started: no UI surface |
| PR | not yet opened at this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | yes (`0685`) |
| Tested at SHA | 3d129b4c1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one migration adds the favourite column, its guard, and a guarded delete of unused suppliers
- [x] Files/areas touched listed: `supabase/migrations/0685_…`, `supabase/harness/0685_…`, three refusal sentences each in `src/lib/i18n/dictionaries/en.ts` and `th.ts` (CI requires them), `docs/`
- [x] Cards affected identified: Suppliers (`suppliers.directory` edit) gains both; Contacts (`clinics.list`) cannot change the favourite or delete; Admin has both; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: all screens, which are spfav t2 to t4

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 121s
=== gates: lint exited 0 after 161s
=== gates: test exited 0 after 153s
=== gates: build exited 0 after 250s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0684), per `check-migration-numbers.mjs`
- [x] `apply-migrations.mjs` status reviewed before applying (685 applied, this one pending)
- [x] `apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly: the column is additive with default `false`; no select rule changed
- [x] Constraints exercised in a `begin … rollback` harness (`supabase/harness/0685_supplier_favourite_and_delete_harness.sql`, `HARNESS-OK`): Suppliers card sets the favourite; Contacts card cannot set, clear or insert it and cannot delete; bill and delivery block; blockers listed only to the card; other shelter untouched; unused supplier goes with its type, branch and payee name
- [x] Down-migration: not written; the file header states the undo (drop triggers, functions, policy, column)
- [x] Production apply plan: `0685` goes with the next release through `apply-migrations.mjs --env production`; nothing reads it, so order against the deploy does not matter

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; proven in the harness
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete all exercised — n/a: no UI surface; delete and update are in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no UI surface; error codes are in the decision file
- [ ] Boundary cases checked — n/a: a boolean column and a delete, no free input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `suppliers` | favourite, delete unused | allowed | pass (harness) |
| exactly `contacts` | vet edit only | favourite and delete refused | pass (harness) |

- [ ] Every login above tested — n/a: both card rows run in the harness; admin is answered by has_permission itself and signed out has no grant on suppliers
- [x] A login that should not have access is blocked server-side (harness, database rules)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: nothing a user can see yet
- [ ] Translatable strings — n/a: refusal sentences only, checked by check-sql-refusal-keys; no screen raises them yet, and the Thai has not been read by a Thai speaker
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The nearest rules still work: the Contacts card still edits a vet supplier (harness)
- [ ] Any shared file touched checked from a second page — n/a: dictionaries gained keys only, no existing value changed; the build gate compiles them
- [ ] **Every fault leaves a test.** — n/a: a new capability, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing was merged)

## 7. Documentation

- [x] Backlog task `spfav.t1` ticked in `docs/backlog-tasks.json` on this branch; the story stays open
- [x] Design choices in `docs/decisions/2027-01-01-supplier-favourite-and-delete.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: database only, no screen sets or shows it until spfav-picker
- [x] Commit messages say why, not just what
- [x] Claims were measured: foreign keys read from the live dev catalogue, behaviour from the harness

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: no app code changed
- [ ] Smoke-tested on test — n/a: no app code changed
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [ ] Boundary or banding assertions — n/a: no threshold
- [x] Evidence pasted into this plan is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [x] No PR-internal reader of the migration, so no ordering constraint
- [ ] Production dry-run — deferred: release manager
- [ ] Backup for a destructive migration — n/a: additive column, two constraints re-made, nothing rewritten

### Rollback

- [x] Rollback stated: app rollback does not revert the migration; it is safe to leave, no deployed code reads it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.6)  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty — n/a: no UI surface, nothing for a person to look at

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: linked from the PR, it is in the diff
- [ ] Handed to the production release manager — n/a: the release manager reads it from the merged PR

Result: pass

Release manager acknowledgement: pending: next release
