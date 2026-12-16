# Test plan: converter and Bills Import carry a discount as a minus line

## Header

| | |
|---|---|
| Feature | Discount as a minus line; a negative total only for a deposit settlement |
| Backlog item | `docs/backlog.md` → `#bdisc` t5 |
| Branch / worktree | `claude/bills-import-discounts` @ `C:\Development\Animal_Shelter_bills-import-discounts` |
| Dev server | n/a: no screen changed |
| PR | this one |
| Tested by / date | Claude, 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | 0fab71780 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/bills-import-convert.mjs`, `scripts/lib/bills-split.mjs`, `scripts/load-bills.mjs`, `scripts/bills-import-dryrun.mjs`, `src/lib/bills/import.ts`, `src/lib/bills/import-bill.ts`, tests
- [x] Cards affected identified: none; no permission changes
- [x] Out of scope: VAT on a discount (#bdisc t4), the bill form, utility lines

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 88s
=== gates: lint exited 0 after 150s
=== gates: test exited 0 after 59s
=== gates: build exited 0 after 244s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [x] Constraints exercised: made-up discounted bill saved through save_bill on dev, rolled back (see the decision file)
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: converter and dry run on the real spreadsheet (read only), 89 discount bills, lines equal to totals
- [ ] Data persists — n/a: no load was run; the save was rolled back on purpose
- [ ] Create / edit / delete — n/a: no screen changed
- [ ] Empty state — n/a: no screen changed
- [x] Invalid input is rejected: unconfirmed overrun stays unpriced; a minus without a deposit link is amountInvalid (tests)
- [x] Boundary cases checked: rounding either way, percentage not read as money, double minus

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | no screen or right changed | unchanged | not tested: no access change |

- [ ] Every login above tested — n/a: no access change
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page changed
- [ ] Manual — n/a: no behaviour a user sees changed
- [ ] Translations — n/a: no new strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] Bill import, load and converter tests pass; rows without a discount behave as before
- [x] Shared files: `import.ts` callers typecheck and build; the web import cannot supply a deposit link, so it refuses a minus as before
- [x] Nothing merged from `main` was broken (gates after sync)

## 7. Documentation

- [x] Backlog task t5 ticked in `docs/backlog-tasks.json`; t4 left open with the measurement
- [x] Design choices in `docs/decisions/2026-12-16-converter-discount-line.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: loading scripts and row checks only; the Import page behaves as before
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives today
- [ ] Boundary assertions — n/a: no threshold on time or permissions
- [ ] Evidence pasted unedited — n/a: gate lines above are pasted from the run
- [ ] Public pages — n/a: not touched
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: code only, ordinary redeploy of the previous commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The bill form refuses a discounted bill with printed VAT unless line VAT is typed (measured) | deferred to backlog, #bdisc t4 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-16

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at
Manual verification by: n/a: no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: release
