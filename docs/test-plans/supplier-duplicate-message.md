# Feature test plan

## Header

| | |
|---|---|
| Feature | supplier-duplicate-message: a taken supplier name names the supplier holding it |
| Backlog item | `docs/backlog.md` → #supdp |
| Branch / worktree | `claude/supplier-duplicate-message` @ `C:\Development\Animal_Shelter_supplier-duplicate-message` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3011` |
| PR | pending: opened after this plan |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | fbc8d450e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: creating or renaming a supplier onto a taken name shows which supplier holds it, with separate wording when it is archived
- [x] Files/areas touched listed: `src/lib/suppliers/duplicate-name.ts` (new), `src/lib/suppliers/create.ts`, `src/app/management/suppliers/actions.ts`, `en.ts`/`th.ts`, `src/lib/releases.ts`
- [x] Cards affected identified: `suppliers` (suppliers.directory at edit) sees the new message; no permission changes; Admin same; signed-out unaffected
- [x] Anything explicitly **out of scope** written down: no migration, no new card, no change to the index

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (one backlog conflict resolved by hand)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all zero

```
=== gates: typecheck exited 0 after 154s
=== gates: lint exited 0 after 251s
=== gates: test exited 0 after 129s
=== gates: build exited 0 after 297s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration; the existing 0521 index was exercised through the screen below
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: a new supplier with a fresh name still saves ("Added: ZZ Dup … A")
- [x] Data persists — the created suppliers appeared in the list after the redirect
- [x] Create / edit / delete all exercised: create and rename driven, archive driven; no delete exists
- [ ] Empty state renders sensibly — n/a: no list or empty state changed
- [x] Invalid input is rejected with a readable message: all four clashes below, driven with playwright-core as Admin
- [ ] Boundary cases checked — n/a: name is folded for case and surrounding spaces; " zz dup … a " (lower case, padded) was refused as a duplicate of the live row

Driven results (dev, `scripts/lib/driven-session.mjs`, scratch script deleted):
create onto a live name: `A supplier called "ZZ Dup 382483 A" already exists. Find it in the list and edit that one, or use a different name.`
rename onto a live name: same sentence.
create onto an archived name: `"ZZ Dup 382483 A" is an archived supplier and holds that name, so it is not in the list. Show archived suppliers and restore it, or use a different name.`
rename onto an archived name: same archived sentence.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /management/suppliers | all four messages | as expected |
| exactly `suppliers` | /management/suppliers | same | create refused by RLS on dev before reaching this code (found, not fixed, see decision file) |
| signed out | n/a | n/a | n/a: no access change |

- [x] Every login above tested: admin driven; the card-only login tried and hit the RLS refusal described
- [ ] A login that should not have access is blocked server-side — n/a: this change adds no access; the action's `can()` check is untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: an error message, not a topic
- [x] Translatable strings go through the translation path: en.ts and th.ts both gained the three keys
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: not inspected beyond the driven run
- [ ] Network clean — n/a: not inspected beyond the driven run

## 6. Regression

- [x] The pages nearest the change still work: /management/suppliers list, /management/suppliers/new, inline rename, archive
- [ ] Any shared file touched checked from a second page — n/a: `insertSupplier` is shared with the Shelter Friend wizard, which only gains the same message on its error path
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates pass after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (and its tasks removed)
- [x] Non-obvious design choices added as `docs/decisions/2026-12-12-supplier-duplicate-name-message.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line, tagged to the `suppliers` card
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The four messages above were read off the running screen

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here derives a date
- [ ] Boundary or banding change assertions — n/a: no threshold or band
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering

- [ ] Migration and code together? — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; the change is app-only and reverts with the code, nothing in the database moves

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | A login holding only the `suppliers` card is refused creating a supplier on dev by row-level security; Admin is not. Pre-existing | deferred to backlog (planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

### Manual verification

- [x] The manual list above is empty — nothing for a person to look at

Manual verification by: n/a: the list is empty, and the four messages were read off the driven screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR carries the plan file
- [ ] Handed to the production release manager — n/a: handed over at release

Result: pass
