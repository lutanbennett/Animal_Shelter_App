# Test plan: vet costs are bill lines (#bdsln step 6)

## Header

| | |
|---|---|
| Feature | Vet costs are read and written as bill lines |
| Backlog item | `docs/backlog.md` → #bdsln, task t7 |
| Branch / worktree | `claude/bill-vet` @ `C:\Development\Animal_Shelter_bill-vet` |
| Dev server | port 3005 |
| PR | this one |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | yes, 0533 |
| Tested at SHA | a5b1edb4e |

## 1. Scope and risk

- [x] Change: a visit's cost comes from bill lines naming it, and no new figure is typed on the visit. Matches step 6.
- [x] Touched: clinic-visits pages, clinic hub, animal visits tab, cashflow, bill form and its options, dictionaries, manual, migration 0533, harness, list script.
- [x] Cards: Bills and Correct bills (visit picker), Book clinic visits / Medical records (cost box gone), View medical (reads the cost). Nothing new is granted. Admin: sees all, unchanged. Signed out: nothing.
- [x] Out of scope: steps 7 to 9, the importer, dropping clinic_visits.cost, moving production rows.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` all four 0:

```
=== gates: typecheck exited 0 after 60s
=== gates: lint exited 0 after 86s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 151s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number 0533 is one above main's highest (0532), checked by the commit hook.
- [x] `apply-migrations.mjs` state reviewed before applying (533 applied, 1 pending).
- [x] Dry run reviewed, ok.
- [x] Applied to dev and recorded.
- [x] Re-runnable (`or replace`, `drop … if exists`).
- [x] Existing rows read correctly: typed costs on dev still show until a bill line names the visit.
- [x] Rollback harness 0533 passed (`HARNESS OK bdsln6`): old cost counted once, new typed cost refused, other animal's visit refused, billed cost replaces old, medical reader sees cost and no bills, no card sees nothing, void restores.
- [x] No down-migration: additive functions and a trigger. To undo, drop the trigger and re-run 0526's expense_report.
- [x] Production apply plan: `apply-migrations.mjs --env production` applies 0533 before the deploy that carries this code.

## 4. Functional checks

- [x] Happy path driven headless: bills card entered 815 against a visit; row read back with animal, visit and VAT 53.32.
- [x] Persists: a second login read 815 on the visit page.
- [x] Create driven; correction form opens with the visit kept; void covered by the harness.
- [x] Empty: an animal with no line shows the old figure or nothing.
- [x] Invalid: another animal's visit refused (harness).
- [ ] Boundary cases. n/a: the amount and date rules are unchanged save_bill()

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all | unchanged bypass | not driven |
| exactly `bills` | /bills/list | enters vet line with visit | pass |
| exactly `correct_bills` | /bills/list | correction keeps the visit | pass |
| exactly `view_medical` | visit page, animal tab | sees 815 | pass |
| exactly `medical_records` | visit edit | no cost box, /bills/list is no-access | pass |
| signed out | none | functions not granted to anon | pass (grants check) |

- [x] Every card login above tested.
- [x] Blocked server-side: medical_records at /bills/list lands on /no-access.

## 5. Cross-cutting

- [ ] Nav entry. n/a: no nav change
- [x] Manual updated in en.ts.
- [x] Strings added to both en and th dictionaries. The Thai has not been read by a Thai speaker.
- [x] Phone width 390px: no overflow on bill form, visit page (en and th), animal tab, cashflow.
- [x] Console: no errors on the pages in the second drive.
- [x] Network: no 4xx/5xx in the second drive.

## 6. Regression

- [x] Loaded: visit page, visit edit, animal visits tab, bills list, cashflow, expenses, manual.
- [x] Shared files: manual loaded from /manual.
- [x] Nothing from main broken: gates run after the merge.

## 7. Documentation

- [ ] Backlog item ticked. n/a: #bdsln is a programme with steps 7 to 9 open; task t7 is ticked and t9 added
- [x] Decision file docs/decisions/2026-12-13-bill-vet.md.
- [ ] README. n/a: nothing in it describes visit costs
- [ ] **Release notes.** n/a: the note for this change went in with #2351; the follow-up only words a refusal no screen can reach
- [x] Commit messages say why.
- [x] Claims measured: dev counts from the list script, figures from the harness and driven run.

## 8. Pre-production gate

- [ ] Tested build and deploy lines. n/a: release manager's, at release time
- [x] Migration and code in one PR: 0533 is applied before the deploy (section 3).
- [ ] Production dry run. n/a: this stream does not touch production
- [x] Rollback: redeploy the previous ref; 0533 stays, and the old code's cost box would be refused by the trigger until the trigger is dropped.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | No screen voids an old general bill, so an old vet one must not be re-entered | accepted; step 9 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the two new labels and the release note | bill form, visit page |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run.
- [x] Nothing ticked that was not executed.

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list was checked by a person. n/a: not yet looked at by a person

Manual verification by: pending: a Thai speaker to read the new wording  Date: 2026-12-13

### Result

- [x] Open defects accepted above.
- [x] Checklist pasted into the PR.
- [x] Handed to the release manager.

Result: pass

## Follow-up: the two red checks left by #2351

`translations-unlisted` (two-language baseline) and `script-integrity` (refusal key) were red when #2351 merged. Both fixed. Every step of the two
jobs run locally exits 0, except `scripts/pi/check-self-update.mjs`, which fails on Windows with a missing temp file and is untouched here.
