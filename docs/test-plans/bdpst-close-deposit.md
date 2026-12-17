# Test plan: Close deposit

## Header

| | |
|---|---|
| Feature | Close an unsettled deposit, on its own card |
| Backlog item | `docs/backlog.md` → `#bdpst` t10 |
| Branch / worktree | `claude/bdpst-close-deposit` @ `C:\Development\Animal_Shelter_bdpst-close-deposit` |
| Dev server | `http://localhost:3002` |
| PR | not yet opened at this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | yes, 0554 |
| Tested at SHA | 652d2352c |

## 1. Scope and risk

- [x] A deposit that will never settle can be closed onto a real type by a login holding the Close deposits card
- [x] Touched: the deposits, expenses and bill list pages, `cards.ts`, `catalogue.ts`, dictionaries, manual, migration 0554
- [x] Cards affected: new `close_deposits` (given to no one). Admin has it through the bypass. `view_expenses` sees the Closing entry label. Signed-out public not affected
- [x] Out of scope: a "held, not overdue" mark (option B in the decision file); who paid and remittances

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` ends with all four exit codes `0`

```
=== gates: typecheck exited 0 after 150s
=== gates: lint exited 0 after 197s
=== gates: test exited 0 after 99s
=== gates: build exited 0 after 247s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] 0554 is one above `main`'s highest (`check-migration-numbers.mjs`)
- [ ] `--status` reviewed — n/a: the dry run reported the same counts, 554 applied and 1 pending
- [x] `--dry-run` ok
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`)
- [x] Re-runnable (`if not exists`, `or replace`, `on conflict`)
- [x] Existing deposits on dev still listed correctly on the report (driven page)
- [x] `supabase/harness/0554_close_deposit_harness.sql` passed: refused without the card; card alone closes and enters no bill; blank reason, stale balance, Deposit as target and a second close refused; total unmoved, Deposit -500, Other +500; voiding the entry reopens the deposit
- [ ] Down-migration — n/a: additive (one column with a default, three functions, one card); unused if the code is rolled back
- [x] Production apply plan: 0554 before the deploy that carries this code

## 4. Functional checks

- [x] Happy path driven headless on dev with `--cards close_deposits`: the 777 row closed
- [x] Persists: gone after reload; read back from the database as a 0 total entry with -777 Deposit and +777 Other; original bill unchanged
- [ ] Create / edit / delete — n/a: close is the only write; undo is the existing Void, covered by the harness
- [ ] Empty state — n/a: unchanged by this PR
- [x] Invalid input refused (harness); the confirm button stays disabled without a type and a reason
- [x] Boundaries: only a positive balance gets the button, and the function refuses otherwise

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | function | allowed | harness setup uses Admin for the bill; bypass unchanged |
| exactly `close_deposits` | deposits report, expenses | close works; bill list refused | pass (driven) |
| no card | function | refused | pass (harness) |
| signed out | function | no execute right for anon | revoked in 0554 |

- [x] Every login above tested or covered as stated
- [x] A login without access is blocked by the server (harness; `/bills/list` gave `/no-access`)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page; the card's tile opens Expenses
- [x] Manual updated (expense report topic)
- [ ] `/management/translations` — n/a: app strings, added to both dictionaries; the Thai is not read by a Thai speaker
- [ ] Mobile viewport 375px — pending: a look at the Close form on a phone; the table scrolls sideways
- [ ] Browser console clean — n/a: driven headless, console not captured
- [ ] Network clean — n/a: driven headless, network not captured

## 6. Regression

- [x] Expenses page loaded and showed Closing entry; the deposits report listed the other deposits
- [ ] Shared file checked from a second page — n/a: dictionary and card additions only, covered by the card checks and build
- [x] Nothing from `main` to break: already up to date

## 7. Documentation

- [x] `#bdpst` ticked (t10 was its last task) and its tasks and name removed
- [ ] Decision file — n/a: built as the 2026-12-16 decision sets out; implementation notes are in the PR body
- [ ] README — n/a: no setup or command changed
- [x] **Release notes.** Added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured (harness and database read-back)

## 8. Pre-production gate

- [ ] Tested SHA is tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — deferred: release manager (the entry's date is taken in Asia/Bangkok in SQL)
- [ ] Boundary assertions — n/a: no threshold or banding change
- [ ] Evidence unedited — n/a: no results table pasted
- [ ] Public pages — n/a: none touched
- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New env var — n/a: none
- [x] Migration and code in one PR: apply 0554 to production before the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Backup — n/a: additive migration
- [x] Apply plan: 0554, production, before the deploy
- [x] Rollback: redeploy the previous build; the schema is additive and stays. Closing entries already made stay and can be voided

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-home-cards.mjs` fails on `propose_website`, the same on `main`; not from this PR | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Close form on a phone, and the Thai wording | Expenses → Deposits not yet settled |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: phone view and Thai wording

Manual verification by: pending: phone view and Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR opens after this commit
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
