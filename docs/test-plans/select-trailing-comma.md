# Feature test plan — select-trailing-comma

## Header

| | |
|---|---|
| Feature | Remove a stray comma from two select lists (Feed Special Diets, a resident's Edit page), and guard against the next |
| Backlog item | none — found during the `0.60.0` release; Lutan asked for the fix in chat, 2026-12-24 |
| Branch / worktree | `claude/select-trailing-comma` @ `C:\Development\Animal_Shelter_select-trailing-comma` |
| Dev server | port 3003 |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | `b7fbd3b0e` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — two commas removed, one guard added
- [x] Files/areas touched listed — `src/lib/diets/special-list.ts`, `src/app/residents/[id]/edit/page.tsx`, `scripts/lib/query-columns.mjs`, `scripts/check-dropped-columns.test.mjs`, `src/lib/releases.ts`, a decision file
- [x] Cards affected identified — the cards that open those two pages: `view_medical`, `medical_records`, `residents`. No access changes
- [x] Out of scope written down — the Edit page still ignores its enclosure read's error

## 2. Automated gates

- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 50s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 103s
=== gates: test — npm test
=== gates: test exited 0 after 84s
=== gates: build — npm run build
=== gates: build exited 0 after 194s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] The new guard fails without the fix — it named `edit/page.tsx:57` and `special-list.ts:98` and nothing else, then passed once both were fixed

## 3. Schema and data — *skip if no migration*

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] Feed Special Diets, morning and evening, signed in as Admin on dev in headless Chrome — the list loads with ingredients and amounts, no error. Before the fix the same page said "Couldn't load the special diets: failed to parse select parameter"
- [x] A resident's Edit page, two residents taken from two enclosures' own pages — *Currently in Front Zone 1* and *Currently in Front Zone 2*, matching the enclosure each came from
- [x] Whether the blank box could have moved an animal — no: read in `edit/actions.ts`, the save looks up the current enclosure itself and a blank choice is not a move
- [ ] A login holding exactly one of the cards — n/a: no gate or permission changed

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: no new text or layout

## 6. Regression

- [x] `check-query-columns.mjs` uses the same reader; the test gate's own column assertions still pass

## 7. Documentation

- [ ] Backlog item ticked — n/a: none exists
- [x] Decision file — `docs/decisions/2026-12-24-stray-comma-in-a-select-list.md`
- [x] **Release notes.** — two lines added to `unreleased`
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | Both lists refused by the database since `0.59.2` | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Feed Special Diets lists the animals | production, signed in, after `0.60.1` |
| 2 | An animal's Edit page names its enclosure | production, signed in, after `0.60.1` |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-24

Manual verification by: pending: the two rows above, on production

### Result

Result: pass
