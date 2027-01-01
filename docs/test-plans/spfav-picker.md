# Feature test plan

## Header

| | |
|---|---|
| Feature | Supplier picker with shared favourites; delete an unused supplier |
| Backlog item | `docs/backlog.md` → #spfav t2-t4 |
| Branch / worktree | `claude/spfav-picker` @ `C:\Development\Animal_Shelter_spfav-picker` |
| Dev server | `http://localhost:3008` |
| PR | opened after this plan |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | 1fe8f3123 |

## 1. Scope and risk

- [x] One sentence: supplier fields use one picker that lists shared favourites first; a Suppliers card holder can star and delete an unused supplier
- [x] Touched: Add a file, bill form, bills list filter, delivery forms, merchandise catalogue, Suppliers page, `src/lib/i18n`, manual; no `worker/`, no migration
- [x] Cards: `suppliers` (star, delete); every card that shows a supplier field sees the new list; Admin unchanged; signed-out public unaffected
- [x] Out of scope: vet clinic drop-downs are not converted (see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` run once; lint failed on two of its scripts, both fixed, and `npm run lint` alone then exited 0 (`all checks passed`). Typecheck was re-run clean; CI runs all four on this head. The gates run, as printed:

```
=== gates: typecheck exited 0 after 136s
=== gates: lint exited 1 after 249s
=== gates: test exited 0 after 205s
=== gates: build exited 0 after 329s
gates: typecheck=0 lint=1 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration; 0685 shipped in PR #3046 and is on dev

## 4. Functional checks

- [x] Happy path: driven headless on dev, starred a supplier, it led the bill form under its type
- [x] Data persists: the star survived a reload; a deleted supplier was still gone after reload
- [x] Create / edit / delete: created a supplier, starred and unstarred it, deleted it
- [x] Empty state: with no favourites the full list shows by type, with search and no Show more
- [x] Invalid input: a used supplier is not deleted; Bills 58, Stock receipts 1, Vet visits 2 were named with Archive instead
- [x] Boundary cases: long names wrap; a supplier with no type shows under Other; several types covered by `picker-groups.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | delivery, merchandise, Add a file pickers | picker works | pass |
| exactly `suppliers` + `bills` | Suppliers page, bill form | star, delete | pass |
| exactly `bills` | bill form | favourites first, no star | pass |
| signed out | none | no new page | n/a |

- [x] Every login above tested (signed out has no new surface)
- [x] Server side: the actions ask `suppliers.directory` at edit, and 0685's triggers and policy refuse without it

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`, Suppliers topic)
- [x] Translatable strings added in English and Thai
- [x] Mobile 375px: the filter picker had no horizontal overflow
- [x] Browser console: no page errors in the driven runs
- [ ] Network clean — n/a: not separately captured; every driven step read back its result

## 6. Regression

- [x] Bill form, bills list, delivery new, merchandise catalogue, Add a file loaded and picked a supplier
- [x] Shared files: dictionaries and manual are covered by typecheck and build
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed; grouping is tested in `src/lib/suppliers/picker-groups.test.mjs`
- [x] Nothing merged from `main` was broken

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2027-01-01-supplier-picker.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Two lines in `unreleased`, one for everyone and one for the Suppliers card
- [x] Commit messages say why
- [x] Claims were measured by the driven runs

## 8. Pre-production gate

- [ ] Tested build and deploy checks — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | minor | The open list was covered by the next field in the bill form | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty — n/a: nothing listed for a person

Manual verification by: n/a: the browser behaviour was driven by script and screenshots were read

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the production release manager — n/a: goes with the next release

Result: pass
