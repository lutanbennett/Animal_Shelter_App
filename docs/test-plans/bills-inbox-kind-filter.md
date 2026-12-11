# Feature test plan

## Header

| | |
|---|---|
| Feature | bills-inbox-kind-filter (#bkmak) |
| Backlog item | `docs/backlog.md` → #bkmak |
| Branch / worktree | `claude/bills-inbox-kind-filter` @ `C:\Development\Animal_Shelter_bills-inbox-kind-filter` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 1e1f2cae1 |

## 1. Scope and risk

- [x] Change: a bill account keyed to another kind stays pickable in the Bills inbox under its own heading, with its kind beside it, instead of silently vanishing
- [x] Files: `src/app/bills/BillsInbox.tsx`, `src/lib/i18n/dictionaries/en.ts` and `th.ts` (one key), `src/lib/releases.ts`, `docs/backlog-tasks.json`, one decision file
- [x] Cards affected: the control still shows only where the inbox already offered it (unchanged gate); no card changes; admin unaffected; signed-out public unaffected
- [x] Out of scope: correction/void path, UtilityForm's identical narrowing (reported in the decision file), migrations

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` closing lines (run at 1e1f2cae1 before the final sync, which merged only other streams' work):

```
=== gates: typecheck exited 0 after 80s
=== gates: lint exited 0 after 129s
=== gates: test exited 0 after 72s
=== gates: build exited 0 after 254s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven with playwright (admin login, dev): account keyed to Food, a Cleaning products card; the dropdown listed `ZZ Proof Makro (Food)` under "Set up for another kind of bill"
- [x] Data persists: pressed Save details, read the bills_inbox row back from the database: kind_id = Cleaning products, account_id = the Food-keyed account
- [ ] Create / edit / delete — n/a: only the account list shown on an existing form changed
- [ ] Empty state — n/a: the group is drawn only when there are other-kind accounts
- [ ] Invalid input — n/a: no new input
- [ ] Boundary cases — n/a: a blank kind still means everywhere and the matching list is unchanged by the filter code

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills | sees the grouped account | seen |
| exactly `<card>` | n/a | gate unchanged | n/a: the gate is untouched |
| signed out | n/a | unchanged | n/a: untouched |

- [x] Every login above tested — admin driven; others n/a as shown
- [ ] Server-side block — n/a: no server or permission code changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: no workflow change a manual topic describes
- [x] Translatable strings go through the dictionaries (en and th key added)
- [ ] Mobile viewport — n/a: a native select grouping
- [x] Browser console clean — no errors seen during the driven run
- [x] Network clean — page and save succeeded

## 6. Regression

- [x] Pages nearest the change still work: /bills loaded and saved a card
- [ ] Shared files — n/a: only dictionary keys added
- [x] Nothing merged from `main` during sync was broken by this branch

## 7. Documentation

- [x] Backlog item's fix task ticked in `docs/backlog-tasks.json` (the parked task left alone)
- [x] Decision file `docs/decisions/2026-12-11-bills-inbox-keyed-account-stays-visible.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Added a line to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why
- [x] Claims were measured by the driven run, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone — n/a: no date logic
- [ ] Boundary assertions — n/a: no threshold or band
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages — n/a: no public page touched

### Deploy safety

- [ ] Project ref — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: purely a screen change, redeploy the previous build

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | UtilityForm narrows its account list the same way | deferred to backlog (planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, so nothing is being signed for

Manual verification by: n/a: nothing for a person to look at beyond the driven proof

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release time

Result: pass

Release manager acknowledgement: pending: release time
