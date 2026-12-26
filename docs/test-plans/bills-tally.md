# Feature test plan

## Header

| | |
|---|---|
| Feature | Bills tally at the top of the backlog page |
| Backlog item | n/a: asked for by Lutan in chat, 2026-12-26 |
| Branch / worktree | `claude/bills-tally` @ `C:\Development\Animal_Shelter_bills-tally` |
| Dev server | n/a: scripts only, the app is not touched |
| PR | the one carrying this file |
| Tested by / date | Claude (backlog session) / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | the gates ran on the code commit of this branch, before a merge of `main` that changed only two backlog documents |

## 1. Scope and risk

- [x] One sentence — a panel on the private backlog page counts bills, receipts and payment slips, loaded and not loaded
- [x] Files touched — `scripts/bills-tally.mjs`, `scripts/lib/bills-tally.mjs`, `scripts/bills-tally.test.mjs`, `scripts/gen-backlog.mjs`, `CLAUDE.md`, a decision file
- [ ] Cards affected — n/a: nothing in the app changes
- [x] Out of scope — loading or changing any bill; the script only reads the database (`begin read only … rollback`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run before the gates (already up to date) and again before the PR (two backlog documents came in)
- [x] `node scripts/gates.mjs` — its closing lines:

```
=== gates: typecheck exited 0 after 186s
=== gates: lint exited 0 after 403s
=== gates: test exited 0 after 172s
=== gates: build exited 0 after 519s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path — run on production from the main checkout with these two script files copied in: 1,119 bills loaded and 42 not, 744 receipts and 363 not, 117 bills with a slip and 1,002 without; the page drew them
- [x] Empty state — no tally file draws no panel (unit test)
- [x] Boundary cases — a cancelled bill, two slips on one bill, look-alike file names, a written-off bill, never 100% while something is left (unit tests)
- [ ] Invalid input — n/a: takes no input; the refusals for a wrong database or an empty answer were written but not triggered
- [ ] Role access — n/a: no page of the app; the backlog page is private to Lutan

## 5. Cross-cutting

- [x] Mobile viewport — headless Chrome at 390px and 900px, page no wider than the window; the 390px picture was looked at
- [ ] Nav, manual, translations — n/a: nothing in the app changes
- [ ] Console and network — n/a: a static page, not a page of the app

## 6. Regression

- [x] The rest of the backlog page — filter present and item count equal to the open count on the generated file
- [ ] Every fault leaves a test — n/a: not a fault fix; the new counting has unit tests

## 7. Documentation

- [ ] Backlog item ticked — n/a: there is no item
- [x] Decision file — `docs/decisions/2026-12-26-bills-tally-on-the-backlog-page.md`
- [ ] **Release notes.** — n/a: nobody using the app can see this page
- [x] Commit messages say why
- [x] Claims were measured — the figures above are the script's own output

## 8. Pre-production gate

- [ ] Deploy checks — n/a: nothing here is deployed
- [x] Rollback — revert the commit, or delete `.local/bills-tally.json` and the panel goes

## Defects found

None.

## Left for manual verification

Nothing.

## Sign-off

Automated checks by: Claude (backlog session)  Date: 2026-12-26

Manual verification by: n/a: no surface in the app; Lutan reads the page itself

Result: pass
