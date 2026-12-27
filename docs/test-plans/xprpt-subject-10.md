# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: repayments to people subject |
| Backlog item | `docs/backlog.md` → #xprpt t5 (left open) |
| Branch / worktree | `claude/xprpt-subject-10` @ `C:\Development\Animal_Shelter_xprpt-subject-10` |
| Dev server | n/a: not started; proof is the database harness |
| PR | see PR |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | yes, 0644 |
| Tested at SHA | af0743598 |

## 1. Scope and risk

- [x] Change adds one subject (repayments, from `bill_remittances`): one migration branch, spec, drawer link, strings, manual, release note
- [x] Files touched: migration 0644, `report_explorer_repayments.sql`, spec.ts, ExplorerDrawer.tsx, explorer page.tsx (links.reimburse), en/th dictionaries, manual, releases.ts, decision file, this plan, backlog-tasks note
- [x] Cards: `bills.reimburse` (read) is asked; no new card; Admin untouched. routes.ts: one entry, bills.reimburse, added to the explorer anyOf (explorer-cards had already merged; spec-opens-page test requires it)
- [x] Out of scope: other subjects; Lao wording

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current origin/main
- [x] `node scripts/gates.mjs` ends with the four exit codes: 

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0644 over 0643)
- [x] `--dry-run` reviewed: ok
- [x] Applied to dev only
- [x] File is re-runnable (create or replace)
- [ ] Existing rows still read correctly — n/a: no table or column changed
- [x] Constraints exercised in a rolled-back harness: 42501 naming `bills.reimburse` with no card and with an unrelated card, repaid total 175 over 3 remittances, filter 175, drill rows 3, 22023 for off-list dimension, metric and filter
- [ ] Down-migration — n/a: header says re-run the 0642 definitions
- [ ] Production apply plan — n/a: release manager applies pending migrations

## 4. Functional checks

- [x] Harness run with `node scripts/run-harness.mjs supabase/harness/report_explorer_repayments.sql`: ended in HARNESS OK
- [ ] Data persists — n/a: harness rolls back by design
- [ ] Create / edit / delete — n/a: no new write path
- [ ] Empty state — n/a: shared explorer code, unchanged
- [ ] Invalid input rejected — n/a: covered by the 22023 assertions in section 3
- [ ] Boundary cases — n/a: covered by the harness seed

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills.reimburse` (harness, not driven) | explorer subject Repayments | returns rows, total 175 | proven by harness |
| unrelated card (harness) | same | refused 42501 naming bills.reimburse | proven by harness |

- [ ] The driven login above tested — n/a: not driven in a browser; harness and the spec-opens-page test only
- [ ] Blocked server-side — n/a: the 42501 assertion in the harness is the server-side refusal

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual topic updated (Report explorer)
- [x] English and Thai strings added; Thai unread by a Thai speaker; Lao not added
- [ ] Mobile viewport — n/a: no layout change
- [ ] Console clean — n/a: no layout change
- [ ] Network clean — n/a: no layout change

## 6. Regression

- [ ] Nearest pages — n/a: only the explorer's lists changed
- [ ] Shared files — n/a: dictionaries and releases.ts gained one entry each
- [ ] Every fault leaves a test — n/a: fixes no fault; the harness is the proof
- [x] Nothing merged from main during sync was broken by this branch

## 7. Release notes

- [x] A shelter user would notice: `unreleased` gained a line in `src/lib/releases.ts`, tagged with the `repay_people` card

## 8. Sign-off

Automated checks by: Claude  Date: 2026-12-27
Manual verification by: pending: nobody has looked at the subject in a browser
Result: pass
