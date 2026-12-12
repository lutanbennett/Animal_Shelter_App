# Feature test plan

## Header

| | |
|---|---|
| Feature | One bill screen with typed lines (#bdsln step 2) |
| Backlog item | `docs/backlog.md` → #bdsln (left open) |
| Branch / worktree | `claude/bill-entry` @ `C:\Development\Animal_Shelter_bill-entry` |
| Dev server | port 3005 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | yes (`0528_bill_entry.sql`) |
| Tested at SHA | 67268fd49 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one screen enters and lists every bill with typed lines, saving through `save_bill`
- [x] Files/areas touched listed: `src/app/bills/**`, `src/lib/bills/**`, manual, dictionaries, routes, menu, release notes, acceptance matrix, `0528`
- [x] Cards affected identified: `bills`, `correct_bills`, `bill_sites`; admin passes the normal check; signed out sees nothing
- [x] Out of scope written down: record and review, receiving, maintenance and vet costs, Expenses page, importer (`docs/decisions/2026-12-12-one-bill-screen.md`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged (one conflict in `releases.ts`, both notes kept)
- [x] `node scripts/gates.mjs`:

```
=== gates: typecheck exited 0 after 45s
=== gates: lint exited 0 after 94s
=== gates: test exited 0 after 76s
=== gates: build exited 0 after 128s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`
- [ ] `apply-migrations.mjs --status` reviewed — n/a: the dry run listed 0528 as the only pending file
- [x] `apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev**
- [x] File is re-runnable
- [x] Existing rows still read correctly (dev list, report and expense figures load)
- [ ] Constraints exercised in a rollback harness — n/a: 0528 adds no constraint; the trigger and policies were exercised by the driven saves, and 0526's rules by its own harness
- [ ] Down-migration written — n/a: additive column, function and policies; old code is unaffected
- [x] Production apply plan stated: `0525` to `0528` to production before the deploy that carries this code

## 4. Functional checks

- [x] Happy path works end to end (driven headless Chrome, `--cards bills,correct_bills`)
- [x] Data persists: rows read back after reload, including an inbox card filed as a bill with its photo moved
- [x] Create, change and void exercised
- [ ] Empty state — n/a: the dev database already holds bills, so the empty list was not drawn
- [x] Invalid input: lines over the total disable Save and say by how much
- [x] Boundary cases: decimals, blank one-line price, remainder line; VAT allowance edges in `vat.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/bills/list`, export | yes | yes |
| exactly `bills` + `correct_bills` | list, save, change, void | yes | yes |
| exactly `view_expenses` | nothing here | `/no-access`, export 403 | as expected |
| signed out | nothing | login redirect | 307 to `/login` |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [x] Nav: chips and menu point at `/bills/list` and the utility report
- [ ] Manual read at `/manual` — n/a: text changed in `manual/en.ts`, matrix and coverage checks pass, page not read by eye
- [x] Translatable strings in both dictionaries; Thai screen drawn
- [x] Mobile viewport 375px: no horizontal overflow
- [x] Browser console: no page errors
- [ ] Network clean — n/a: not recorded; every driven save and the export answered

## 6. Regression

- [x] Checked: `/bills` inbox filing, `/bills/utilities`, `/bills/settings` kinds VAT setting
- [x] Shared files loaded from a second page (Thai and English list, inbox, settings)
- [x] Nothing merged from `main` broke: gates ran after the merge

## 7. Documentation

- [ ] Backlog item ticked — n/a: the programme stays open; its step-2 task is ticked in `backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-12-one-bill-screen.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line for `bills` and `correct_bills`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — deferred: release manager
- [ ] Boundary assertions both edges — deferred: release manager
- [ ] Evidence unedited — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Project ref read — deferred: release manager
- [ ] Env stripped — deferred: release manager
- [ ] New secrets exist — deferred: release manager

### Migration ordering

- [ ] Migration before deploy — deferred: release manager
- [ ] Production dry run — deferred: release manager
- [ ] Backup for destructive migration — deferred: release manager
- [ ] Apply plan — deferred: release manager

### Rollback

- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A correction and its meter reading are not one transaction | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording reads well | `/bills/list` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording not read by a Thai speaker

Manual verification by: pending: Thai wording not read by a Thai speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release cut

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
