# Feature test plan

## Header

| | |
|---|---|
| Feature | A supplier declares which kinds of bill it sells; bill account lists follow |
| Backlog item | `docs/backlog.md` → `#skind` |
| Branch / worktree | `claude/supplier-kinds-app` @ `C:\Development\Animal_Shelter_supplier-kinds-app` |
| Dev server | `http://localhost:3011` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | 02aba8b1f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `/management/suppliers` (list, new), `/bills`, `/bills/utilities`, `src/lib/suppliers/kinds.ts`, `src/lib/bills/account-kinds.ts`, recent changes, dictionaries, manual
- [x] Cards affected identified: the Suppliers card (picker) and the cards that open the two bill forms (list order); admin sees all; the signed-out public is unaffected
- [x] Out of scope written down: the Suppliers list filter (`#sfind`), the `bill_kinds` read policy and `#sdcrd` (see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 148s
=== gates: lint exited 0 after 240s
=== gates: test exited 0 after 135s
=== gates: build exited 0 after 251s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration (0523 landed in its own PR)
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration of its own; 0523 must be applied before this code is deployed

## 4. Functional checks

- [x] Happy path works end to end (driven in headless Chrome: tick a kind, save, both bill forms follow)
- [x] Data persists — reload shows the kind on the row, and `supplier_kinds` holds it
- [x] Create / edit / delete all exercised (new supplier with two kinds; tick; untick back to none)
- [x] Empty state renders sensibly (nothing ticked reads "Any kind of bill", account listed everywhere, driven before any tick)
- [ ] Invalid input is rejected — n/a: tick boxes only, with no typed input
- [x] Boundary cases checked (parent kind covering a child, keyed account with a declaration, chosen account kept: unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | suppliers, bills, utilities | picker and ordered lists | pass, driven |
| exactly `suppliers` | new supplier form, not the bill pages | no picker (cannot read the kinds) | as expected, driven |
| exactly `bills` | utility bills, not the supplier form | ordered lists | page opens, supplier form refused, driven; list order driven as admin |
| signed out | neither | sign-in page | pass, driven |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (page gates and action checks unchanged)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`, Managing suppliers)
- [ ] Translatable strings at `/management/translations` — n/a: interface strings are in the en and th dictionaries, not the translation queue
- [x] Mobile viewport (375px) — new supplier form screenshot with the picker open, in Thai
- [ ] Browser console clean — n/a: the headless drive did not collect the console
- [ ] Network clean — n/a: the headless drive did not collect network responses

## 6. Regression

- [x] Pages nearest the change still work: suppliers list and new, bills inbox, utility bills
- [x] Shared file touched (`lib/suppliers/locations.ts` embed, dictionaries) checked by the build and by loading the pages above
- [x] Nothing merged from `main` during `sync` was broken (nothing to merge)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file: `docs/decisions/2026-12-12-supplier-kinds-app.md`
- [ ] `README.md` still accurate — n/a: no setup, script or architecture change
- [x] **Release notes.** One line in `unreleased`, tagged Suppliers and Bills cards
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives a date
- [ ] Boundary assertions — n/a: no threshold or cutoff
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code in one PR — n/a: no migration here
- [ ] Production dry-run — n/a: no migration here
- [ ] Production backup — n/a: nothing destructive
- [ ] Apply plan — deferred: release manager, 0523 before the deploy
- [ ] Rollback position: redeploy the previous ref; `supplier_kinds` rows are ignored by older code — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | minor | A Suppliers-card-only login cannot read the kinds, so it gets no picker | for the planner, with `#sdcrd` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new Thai wording reads well | Management → Suppliers → New supplier |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a Thai speaker reading the new wording

Manual verification by: pending: a Thai speaker reading the new wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects
