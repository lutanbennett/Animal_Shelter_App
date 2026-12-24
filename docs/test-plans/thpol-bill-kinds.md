# Feature test plan

## Header

| | |
|---|---|
| Feature | Bill categories get a Thai name (#thpol t2) |
| Backlog item | `docs/backlog.md` → #thpol |
| Branch / worktree | `claude/thpol-bill-kinds` @ `C:\Development\Animal_Shelter_thpol-bill-kinds` |
| Dev server | `http://localhost:3007` |
| PR | pending |
| Tested by / date | Claude, 2026-12-24 |
| Carries a migration? | yes, 0627 |
| Tested at SHA | 09a4e724d |

## 1. Scope and risk
- [x] Change is described in one sentence: bill category names go through the label path so they can be given a Thai name.
- [x] Files touched: migration 0627, `management/expenses/page.tsx`, `lib/bills/form-options.ts`, en/th dictionaries, releases.
- [x] Cards affected: `translations` (new section appears), `reports.expenses` and `bills.all` readers; Admin the same; signed-out public not affected.
- [x] Out of scope: Expenses CSV, tax pack, bills settings and import still show the typed English.

## 2. Automated gates
- [x] `node scripts/worktree.mjs sync` — merged cleanly
- [x] `node scripts/gates.mjs` ends with four exit codes of 0

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 105s
=== gates: test exited 0 after 74s
=== gates: build exited 0 after 83s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data
- [x] Migration number is one above the highest on `main`, and no other open PR carries one
- [x] `--status` reviewed before applying
- [x] `--dry-run` reviewed
- [x] Applied to dev and recorded in `schema_migrations`
- [x] File is re-runnable (add column if not exists, on conflict update, drop if exists)
- [x] Existing rows still read correctly: Expenses in English shows Food and Other as before
- [ ] Constraints exercised in a rollback harness — n/a: additive column, registry row and trigger; no constraint added
- [ ] Down-migration — n/a: additive; the undo is in the file header
- [x] Production apply plan: `node scripts/apply-migrations.mjs --env production`, 0627, at the next release

## 4. Functional checks
- [x] Happy path: gave Food and Other a Thai name on Translations; Expenses in Thai shows them, in English shows the typed names
- [x] Data persists after reload
- [ ] Create / edit / delete — n/a: only the label save was exercised
- [x] Empty state: a category with no Thai shows the typed English
- [ ] Invalid input — n/a: the existing label save path is unchanged
- [ ] Boundary cases — n/a: unchanged label path

### Role access matrix
| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Translations, Expenses | sees and saves | pass |
| exactly `translations` | not driven | n/a | pending: not driven |
| signed out | n/a | refused | n/a |

- [x] Admin tested
- [ ] Blocked server-side — n/a: `expense_kinds()` keeps its `reports.expenses` check; label save keeps `translations.manage`

## 5. Cross-cutting
- [ ] Nav entry — n/a: no new page
- [ ] Manual — n/a: Translations topic unchanged in behaviour
- [x] Translatable strings go through the translation path, checked at `/management/translations`
- [ ] Mobile viewport — n/a: no layout change
- [x] Browser console clean
- [x] Network clean

## 6. Regression
- [x] Expenses (en and th) loaded; the bills form page loads
- [x] No shared nav/manual file touched
- [ ] Every fault leaves a test — n/a: a feature, not a fault fix
- [x] Nothing from `main` broken by this branch

## 7. Documentation
- [x] Backlog item ticked on this branch
- [x] Decision `docs/decisions/2026-12-24-bill-kinds-on-the-label-path.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Line added to `unreleased`, tagged to the translations card
- [x] Commit messages say why
- [x] Claims were measured on dev, not reasoned

## 8. Pre-production gate
- [ ] Production migration applied — deferred: release manager
- [ ] Deployed build checked — deferred: release manager

## Left for manual verification
| What | Where |
|---|---|
| Thai wording of the two names | Translations → Money |

## Defects
None.

## Sign-off
Automated checks by: Claude  Date: 2026-12-24
Manual verification by: pending: Lutan has not looked at the screens
Result: pass
