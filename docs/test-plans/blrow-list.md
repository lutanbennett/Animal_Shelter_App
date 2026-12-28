# Feature test plan

## Header

| | |
|---|---|
| Feature | All bills as one row per bill |
| Backlog item | `docs/backlog.md` → #blrow t2 |
| Branch / worktree | `claude/blrow-list` @ `C:\Development\Animal_Shelter_blrow-list` |
| Dev server | `http://localhost:3011` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 663c7565a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: /bills/list draws one linked row per bill instead of a card with its files and controls
- [x] Files/areas touched listed: `/bills/list` (page, new rows.ts), bill-card.tsx, `/bills/[id]` back link, dictionaries, manual, release note
- [x] Cards affected identified: the cards granting bills.all (tested with `bills`); no change to who may do anything
- [x] Anything explicitly **out of scope** written down: search, filters, paging and download are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with four zeros

```
=== gates: typecheck exited 0 after 97s
=== gates: lint exited 0 after 131s
=== gates: test exited 0 after 108s
=== gates: build exited 0 after 233s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: 50 rows of 1214 bills, a row opens its bill
- [x] Data persists: filters live in the address and survive opening a bill and going back (browser Back, same scroll position, and the page's own back link)
- [ ] Create / edit / delete all exercised — n/a: the list only reads; the bill page's controls are unchanged and were seen drawn
- [ ] Empty state renders sensibly — n/a: the empty-state lines are unchanged code
- [ ] Invalid input is rejected — n/a: no new input; a row's back value is only appended after /bills/list?
- [x] Boundary cases checked: voided, no supplier, unallocated only, long supplier name, filtered page 2

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills/list, /bills/<id> | yes | yes |
| exactly `bills` | /bills/list | yes | 50 rows |
| exactly `view_residents` | /bills/list | refused | "You don't have access to this page" |
| signed out | /bills/list | sign-in | redirected to /login |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (URL opened directly)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and the new text is on `/manual`
- [ ] Translatable strings checked at `/management/translations` — n/a: interface dictionary strings (en, th, lo), not shelter-entered content
- [x] Mobile viewport (375px): no overflow (the supplier and animal filters overflowed by 18px before this change's fix)
- [x] Browser console: no page errors
- [x] Network: the only 4xx seen is `/api/pi-status` 404, which dev has no route answer for and this change does not touch

## 6. Regression

- [x] `/bills` (375px, no overflow) and `/bills/<id>` (card and controls drawn) loaded
- [x] Shared files checked by loading: `/manual`, `/bills`
- [ ] Every fault leaves a test — n/a: a layout change, not a fault fix; no logic worth a unit test beyond the typecheck
- [x] Nothing merged from `main` during `sync` was broken (nothing to merge)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices in `docs/decisions/2026-12-28-bills-list-rows.md`
- [ ] `README.md` still accurate — n/a: it does not describe the list's layout
- [x] **Release notes.** one line in `unreleased`, tagged with the `bills` card
- [x] Commit messages say why
- [x] Claims were measured: page size and load time, before and after, in the PR

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed build checks, deploy safety and rollback — deferred: release manager (code only, no migration, no new secret; rollback is redeploying the previous commit)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Filter dropdowns overflowed a 375px screen by 18px | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty — n/a: nothing left for a person; layouts were checked from headless screenshots

Manual verification by: n/a: the manual list is empty

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads the plan at release

Result: pass

Release manager acknowledgement: pending: at release
