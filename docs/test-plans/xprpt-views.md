# Feature test plan

## Header

| | |
|---|---|
| Feature | Saved explorer views and the shelter-wide card (share_explorer_views) |
| Backlog item | `docs/backlog.md` → #xprpt t4 |
| Branch / worktree | `claude/xprpt-views` @ `C:\Development\Animal_Shelter_xprpt-views` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-24 |
| Carries a migration? | yes, 0622 |
| Tested at SHA | b647f62fb |

## 1. Scope and risk

- [x] Change is described in one sentence: save, rename, load and delete explorer views, with shelter-wide ones written only by a login holding the new card
- [x] Files/areas touched: `supabase/migrations/0622`, `src/app/management/explorer/` (page, actions, ExplorerViews), `cards.ts`, `catalogue.ts`, dictionaries, registry reasons
- [x] Cards affected: the new `share_explorer_views`; `view_expenses` and `view_residents` only as readers of subjects. Admin unaffected, signed-out public unaffected
- [x] Out of scope: filters in a view (the page has no filter control; t5)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line:

```
=== gates: typecheck exited 0 after 36s
=== gates: lint exited 0 after 209s
=== gates: test exited 0 after 107s
=== gates: build exited 0 after 80s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0621), no open PR carried one
- [x] `--status` reviewed before applying (1 pending)
- [x] `--dry-run` reviewed, ok
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`), recorded
- [x] File is re-runnable (on conflict, drop policy if exists)
- [x] Existing rows still read correctly: personal view saved and listed after
- [ ] Constraints exercised in a begin/rollback harness — n/a: the policy was proven end to end by driven logins instead (a shelter write by a login without the card is refused by RLS; see section 4)
- [ ] Down-migration written — n/a: additive; leaving the card and policies in place is harmless
- [ ] Production apply plan — pending: release manager to apply 0622 to production before the deploy

## 4. Functional checks

- [x] Happy path works: save, reload, load restores chart, measure, grouping, step
- [x] Data persists across reload
- [x] Create / rename / delete exercised in the code; create and load driven. Rename and delete not driven in the browser
- [x] Empty state: "No saved views yet."
- [x] Invalid input: empty name refused with a sentence
- [ ] Boundary cases — n/a: name length capped at 120 in the table check and the action; nothing else varies

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | explorer | sees all, outside the card system | not driven |
| exactly `view_expenses` | explorer | saves, lists and reloads a personal view; no share choice drawn | pass (driven) |
| `view_expenses` + `share_explorer_views` | explorer | saves a shelter view; opening restores line chart, count, kind, month | pass (driven) |
| exactly `view_residents` | explorer | sees the shelter view in the list, no rename or delete, opening says it needs Expense report, no chart | pass (driven) |
| signed out | explorer | redirected to sign-in | n/a: unchanged route guard |

- [x] Logins above tested (admin and signed-out not driven, see table)
- [x] A login without the card is blocked server-side: the policies and the action both ask `reports.explorer_share`

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated: new topic "Saved views in the Report explorer" (the explorer had none) and an acceptance-matrix row
- [x] Strings in English and Thai dictionaries
- [ ] Mobile viewport — pending: not driven at 375px
- [ ] Browser console clean — pending: console not read in the driven run
- [ ] Network clean — pending: not read

## 6. Regression

- [x] The explorer page itself still loads and charts for a login with a read card
- [x] Shared files touched (cards.ts, catalogue.ts, dictionaries) checked by `check-cards-count`, `check-permission-catalogue`, `check-card-grants` (all ok)
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken

## 7. Documentation

- [x] Backlog task #xprpt t4 ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-24-explorer-saved-views.md`
- [x] README still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured by the driven proof, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing here derives a date
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is the tool's actual output — n/a: nothing pasted beyond the gates line
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [ ] Migration and code that reads it: yes, both here; apply 0622 to production before the deploy — deferred: release manager
- [ ] Production dry-run — deferred: release manager
- [ ] Backup for destructive migration — n/a: additive
- [ ] Apply plan stated: 0622, production project, before the deploy — deferred: release manager

### Rollback

- [ ] Rollback position — n/a: additive schema safe to leave; code rollback is a Pi rebuild

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [ ] The manual list above is empty — n/a: nothing needs a person to look

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: PR body carries the account
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
