# Test plan: mrhub-supplier

## Header

| | |
|---|---|
| Feature | The supplier page is a hub: spend, bills owed, latest deliveries, vet visits |
| Backlog item | `docs/backlog.md` → #mrhub t5 |
| Branch / worktree | `claude/mrhub-supplier` @ `C:\Development\Animal_Shelter_mrhub-supplier` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | see GitHub |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | edc974fcd |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/suppliers/[id]/` (page, `HubParts.tsx`, `hub-data.ts`), `src/app/deliveries/page.tsx` (`?supplier=`), dictionaries en/th, manual, releases
- [x] Cards affected identified: each part asks reports.expenses, bills.reimburse, stock.delivery or clinics.list; the page still opens on suppliers.directory
- [x] Out of scope: no unpaid supplier invoices (not recorded by the system); spend is this year and last only

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 52s
=== gates: lint exited 0 after 99s
=== gates: test exited 0 after 100s
=== gates: build exited 0 after 122s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless on dev for one vet supplier; spend ฿264,758 equals the sum of that supplier's folds on Expenses 2026, bills owed ฿123 equals Repay people, the delivery line equals /deliveries?supplier=, clinic visits 2 equals /clinics/<id>
- [ ] Data persists — n/a: read-only page
- [ ] Create / edit / delete all exercised — n/a: no write added
- [x] Empty state renders: non-vet supplier shows no visits part; 2025 spend shows ฿0
- [ ] Invalid input is rejected — n/a: no input added; a non-uuid ?supplier= is ignored by a pattern check
- [x] Boundary cases checked: long supplier name at 375px, supplier with no data in a part

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | every part | pass |
| exactly `suppliers` | page | no parts, contact details only | pass |
| `suppliers` + `view_expenses` | page | spend only, link to Expenses | pass |
| `suppliers` + `record_delivery` | page | deliveries only | pass |
| signed out | no | sent to /login | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (signed out redirected; the page guard is unchanged)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — n/a: dictionary strings only; Thai page read and shows the new heading
- [x] Mobile viewport (375px) — no overflow
- [x] Browser console clean apart from `/api/pi-status` 404, which is dev having no Pi
- [x] Network clean apart from the same 404

## 6. Regression

- [x] /deliveries, /management/suppliers, /bills/list?supplier= load
- [x] Shared files (dictionaries, deliveries page) checked from the pages above
- [ ] Every fault leaves a test — n/a: new feature, fixes no fault
- [x] Nothing merged from `main` during `sync` was broken (later syncs merged sibling streams; one releases.ts conflict kept both lines, gates rerun)

## 7. Documentation

- [x] Task ticked in `docs/backlog-tasks.json`
- [x] Decision recorded in `docs/decisions/2026-12-30-mrhub-supplier-hub.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Line added to `unreleased`, tagged `suppliers`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — deferred: release manager
- [ ] Boundary assertions — n/a: no banding or threshold change
- [ ] Evidence unedited — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: code only, no migration; redeploy the previous SHA

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing left for a person to look at

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the committed file is linked from the PR
- [ ] Handed to the production release manager — n/a: the release manager reads docs/test-plans

Result: pass

Release manager acknowledgement: pending: pre-deploy pass
