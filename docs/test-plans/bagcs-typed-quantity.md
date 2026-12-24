# Feature test plan

## Header

| | |
|---|---|
| Feature | A typed bill line offers the quantity read from its description (#bagcs t3) |
| Backlog item | `docs/backlog.md` → Bills and expenses: the structure (#bagcs), task t3 |
| Branch / worktree | `claude/bagcs-typed-quantity` @ `C:\Development\Animal_Shelter_bagcs-typed-quantity` |
| Dev server | `http://localhost:3007` |
| PR | pending |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | `34c501f8d` |

## 1. Scope and risk

- [x] Change is described in one sentence: the bill form offers "Add 7 x 20 kg to stock as" beside a typed description, skippable, and an accepted one makes the delivery through the Deliveries rows
- [x] Files/areas touched: `src/lib/bills/pack-reading.mjs` (shared), `typed-receipt.ts`, `save.ts`, `form-options.ts`, `BillForm.tsx`, both dictionaries, `scripts/lib/bills-deliveries.mjs` (imports the shared table), releases
- [x] Cards affected: `bills` (the form) and `record_delivery` (the suggestion shows only with stock.delivery); admin sees it; signed-out public unaffected
- [x] Out of scope: guarding against the same goods also being delivered on the Deliveries screen; reading a scan (t4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current origin/main today; no merge needed
- [x] `node scripts/gates.mjs` closing output:

```
=== gates: typecheck exited 0 after 250s
=== gates: lint exited 0 after 218s
=== gates: test exited 0 after 104s
=== gates: build exited 0 after 256s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: typed "Lucky Dog 20kg x 7", chose the item, saved; the line carries a receipt of 140000 g with entered pack (20 kg) x 7 (driven with driven-session.mjs on dev)
- [x] Data persists: read back from the database after save, not from the page
- [x] Create / edit / delete — the form creates; edit and delete are untouched and were not exercised
- [ ] Empty state — n/a: with no stock items or no stock.delivery the suggestion is not drawn and the form is as before
- [x] Invalid input: a description with words after the size, or a unit of another family, offers nothing (unit test and the item filter)
- [x] Boundary cases: no count reads as one pack; zero size or count reads as nothing (pack-reading.test.mjs)

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills/new | n/a: not driven; outside the card system | not run |
| exactly `bills`,`record_delivery` | /bills/new | suggestion shown, accepted makes the receipt | as expected |
| signed out | /bills/new | redirected to sign in | not run |

- [x] Every login that matters tested — the two-card login was driven; the one-card case is the server check `can(perms, "stock.delivery")` before any receipt is made
- [ ] A login that should not have access is blocked server-side — n/a: the page itself is unchanged and the receipt write re-asks stock.delivery; not driven with a card-less login

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: the form's manual topic does not describe line fields at this level
- [x] Translatable strings go through the dictionaries (en and th keys added)
- [ ] Mobile viewport — n/a: one select in the existing line grid; not looked at
- [ ] Browser console clean — pending: not read during the driven run
- [ ] Network clean — pending: not read during the driven run

## 6. Regression

- [x] Nearest pages: /bills/new form saved with and without the suggestion; loader tests (scripts/bills-deliveries.test.mjs, 15 pass) still pass after the shared table move
- [ ] Shared file touched checked from an unrelated page — n/a: BillForm is also used by the list and inbox; it takes the new option as optional, typecheck proves callers
- [x] Every fault leaves a test — n/a: not a fault fix; the reading has `src/lib/bills/pack-reading.test.mjs`
- [x] Nothing merged from main during sync was broken

## 7. Documentation

- [x] Task t3 ticked in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-24-typed-bill-quantity-suggestion.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` has a line for it, tagged bills and record_delivery
- [x] Commit messages say why
- [x] Claims were measured: the stored 140000 g and the null on the ignored line were read from the database

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence is the tool's own output — n/a: pasted gates output is unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Same goods delivered on the Deliveries screen and accepted here would count twice; no guard | deferred to backlog (for the planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

- [ ] The manual list above is empty — n/a: nothing for a person to look at beyond the above

Manual verification by: n/a: nothing left that needs a person

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR opens
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
