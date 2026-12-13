# Feature test plan

## Header

| | |
|---|---|
| Feature | Expenses reads bill lines with their supplier; Type, supplier, month pivot |
| Backlog item | `docs/backlog.md` → `#bdsln` step 7, `#expac` t4 and t5 |
| Branch / worktree | `claude/bill-expenses-lines` @ `C:\Development\Animal_Shelter_bill-expenses-lines` |
| Dev server | port 3001 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | yes |
| Tested at SHA | b06e1c4d4 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: Management → Expenses page and export, `src/lib/bills/expense-groups.ts` and `export.ts`, dictionaries, manual, migration `0534`
- [x] Cards affected identified: View expenses only, plus Admin; signed-out unaffected
- [x] Out of scope written down: importer (step 8), moving and dropping old tables (step 9), the bill type tree

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zero exit codes

```
=== gates: typecheck exited 0 after 29s
=== gates: lint exited 0 after 118s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 80s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable
- [x] Existing rows still read correctly: month, type and source totals identical before and after, per dev shelter
- [x] The 0534 harness in `supabase/harness/` passed: two lines of one bill carry the supplier and sum to the bill, a month-only line is returned, and a login without `reports.expenses` is refused
- [ ] Down-migration — n/a: two report functions only, the previous bodies are in 0533 and 0520/0526
- [x] Production apply plan stated: `0534` on production before the deploy

## 4. Functional checks

- [x] Happy path works end to end: all three orders and the download, signed in with only View expenses
- [ ] Data persists — n/a: the page only reads
- [ ] Create / edit / delete — n/a: the page only reads
- [ ] Empty state — n/a: unchanged by this PR
- [ ] Invalid input — n/a: no input beyond the year and order links
- [x] Boundary cases: no supplier, a named supplier, a two-line bill counted once, a month-only bill

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_expenses` | page and export | yes | pass |
| a login without `reports.expenses` | report functions | refused | pass (harness) |
| admin | page | yes, Admin bypass unchanged | not driven |
| signed out | export | 401, unchanged code | not driven |

- [ ] Every login above tested — n/a: access checks are unchanged; Admin and signed-out were not driven
- [x] A login that should not have access is blocked server-side (harness)

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings are in both dictionaries (Thai not read by a Thai speaker)
- [x] Mobile viewport (400px wide): folds usable, the day table scrolls sideways as before
- [ ] Browser console clean — n/a: not read in the driven run
- [ ] Network clean — n/a: not read in the driven run; page and export loaded

## 6. Regression

- [x] Month then type and Type then month still show the same totals
- [x] `billsCsv`'s other caller (All bills export) keeps its columns: the new ones are opt-in
- [x] Nothing merged from `main` during `sync` was broken: nothing new merged

## 7. Documentation

- [x] Backlog tasks ticked (`expac.t4`, `expac.t5`, note on `bdsln.t5`) and a Proof line on `#expac`
- [x] Decision file `docs/decisions/2026-12-13-bill-expenses-lines.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Line added for View expenses
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed
- [ ] Boundary or banding — n/a: none changed
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages — n/a: no public page changed
- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [x] Migration and code ship together: apply `0534` before the deploy
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive migration backup — n/a: not destructive
- [x] Apply plan stated: `0534`, production, before the deploy
- [x] Rollback: redeploy the previous build; the old code still works against `0534` for the report (extra columns ignored), but its month-only rows would show one line per bill with a count of 1

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new pivot on a phone, after release (`expac.t6`) | Management → Expenses |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty or checked — pending: Lutan's phone look after release (expac.t6)

Manual verification by: pending: Lutan's phone look after release (expac.t6)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR not yet open
- [ ] Handed to the production release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: next release
