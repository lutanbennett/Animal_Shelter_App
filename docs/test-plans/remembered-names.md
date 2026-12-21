# Feature test plan: remembered-names

## Header

| | |
|---|---|
| Feature | Remembered names page (supplier_payees list, Forget gated on the Suppliers card); Bills slip attach always remembers the payee, no tick |
| Backlog item | `docs/backlog.md` → #lrnnm t5, t7 |
| Branch / worktree | `claude/remembered-names` @ `C:\Development\Animal_Shelter_remembered-names` |
| Carries a migration? | no |
| Tested at SHA | ca7dc1672 |

## 1. Scope and risk

- [x] Change is described in one sentence: a Remembered names page under Suppliers, and slip attach saves the payee name every time
- [x] Files touched: `src/app/bills/{actions.ts,BillsInbox.tsx,page.tsx}`, `src/app/management/suppliers/{actions.ts,page.tsx,remembered-names/}`, `routes.ts`, both dictionaries, manual, releases, design file, backlog tasks
- [x] Cards affected: `suppliers` (suppliers.directory edit) sees Forget; `bills` (bills.all) attach now always remembers if the login also holds suppliers.directory edit; Admin unchanged
- [x] Out of scope: resident and stock names (t2-t4), any migration or new card

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in (already up to date)
- [x] `node scripts/gates.mjs` ends with the line below, as printed

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration — n/a: no schema change; 0573 already allows delete to suppliers.directory

## 4. Functional checks

- [x] Slip attach driven in headless Chrome: attached a seeded slip to a bill, read back a supplier_payees row, source learned, right supplier, card attached
- [x] Forget driven: login holding `suppliers` saw the row and Forget, pressed it, row gone on read-back
- [x] A login holding only `bills` could not open the page and saw no Forget button
- [ ] Processor-name and 23505 branches — n/a: code unchanged, not re-driven
- [ ] Invalid input — n/a: the page takes no typed input

## 5. Cross-cutting

- [x] Nav: button on Suppliers opens the page; route entry added at read level
- [x] Manual paragraph added under Managing suppliers
- [ ] Mobile viewport — pending: not looked at on a phone
- [x] Strings in both English and Thai dictionaries

## 6. Regression

- [x] Bills inbox still loads and attaches; Suppliers page still loads (both visited in the driven runs)
- [ ] Every fault leaves a test — n/a: feature change, proved by driven checks

## 7. Documentation

- [x] t5 and t7 ticked in `docs/backlog-tasks.json`; `check-backlog-tasks.mjs` passes
- [x] Design file's plain-English section corrected (no tick)
- [ ] README — n/a: not affected
- [x] Release note added to `unreleased`

## 8. Pre-production gate

- [ ] Pre-production gate — n/a: no deploy in this PR

## Left for manual verification

| What | Why |
|---|---|
| Look at the page on a phone | not driven at 375px |

Result: pass

Automated checks by: Claude  Date: 2026-12-21
Manual verification by: pending: phone-width look at Remembered names
