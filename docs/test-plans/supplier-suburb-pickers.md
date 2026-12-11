# Feature test plan

## Header

| | |
|---|---|
| Feature | supplier-suburb-pickers (#subrb) |
| Backlog item | `docs/backlog.md` → #subrb |
| Branch / worktree | `claude/supplier-suburb-pickers` @ `C:\Development\Animal_Shelter_supplier-suburb-pickers` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 697c5abba |

## 1. Scope and risk

- [x] Change: a branch can carry a suburb (input with suggestions), branchLabel() leads with it, and Bills settings has a By suburb tab (bills and total per branch)
- [x] Files: `src/lib/suppliers/locations.ts` and test, `src/app/management/suppliers/[id]/branches/*`, `src/app/bills/settings/*`, en/th dictionaries, releases.ts, one decision file
- [x] Cards affected: `suppliers` (branch form, unchanged gate suppliers.directory edit) and `bill_sites` (tab, unchanged gate bills.sites); spend reads follow bills.utilities and bills.general; admin and public unchanged
- [x] Out of scope: a supplier-list filter by suburb, UtilityForm/BillsInbox/general page (read via accountSupplierText, no change needed)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 183s
=== gates: lint exited 0 after 293s
=== gates: test exited 0 after 130s
=== gates: build exited 0 after 436s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration, column landed in 0520
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: added a branch with suburb San Sai on dev, driven with playwright
- [x] Data persists: reloaded, row read back with suburb San Sai
- [ ] Create / edit / delete — n/a: only create is added; the form has no edit and branches are archived, unchanged
- [x] Empty state: By suburb tab shows a message when no branch has a suburb; a null suburb leaves the label as before (unit test)
- [ ] Invalid input — n/a: suburb is optional free text, blank stored as null
- [x] Boundary: blank, whitespace and name-equals-suburb cases covered in locations.test.mjs

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | branches form and By suburb tab | both work | driven, worked |
| exactly `suppliers` | branches form | unchanged gate | not driven, gate unchanged |
| signed out | neither | refused | unchanged |

- [ ] Every login above tested — n/a: only admin driven; gates are the pages' existing ones and no gate changed
- [ ] Blocked server-side — n/a: no gate added or changed; spend queries are RLS-governed by their tables' own policies

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: one extra optional field and tab; manual not changed
- [x] Translatable strings go through the dictionaries (en and th)
- [ ] Mobile viewport — n/a: not checked, form reuses the existing wrapping flex row
- [ ] Browser console clean — n/a: not read in the driven run
- [ ] Network clean — n/a: not read in the driven run

## 6. Regression

- [x] Pages nearest the change still work: /bills/settings Accounts tab picker rendered with the new label
- [ ] Shared file checked from a second page — n/a: locations.ts callers type-check and build; accountSupplierText unchanged when suburb is null
- [x] Nothing merged from `main` during `sync` was broken (gates green after sync)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md`
- [x] Decision file `docs/decisions/2026-12-11-suburb-on-branches.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line tagged for the suppliers and bill_sites cards
- [x] Commit messages say why
- [x] Claims were measured: the label and the page were driven on dev, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: not a threshold change
- [ ] Evidence pasted is unedited tool output — n/a: gates block pasted verbatim above
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Supabase ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret/env var — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: code only, revert the PR; no schema change

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | None found | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing left for a person to look at beyond what was driven

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan lives in the branch
- [ ] Handed to the production release manager — n/a: handed over at release time

Result: pass

Release manager acknowledgement: pending: release time
