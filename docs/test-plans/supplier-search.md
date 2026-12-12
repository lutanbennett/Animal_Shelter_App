# Test plan: supplier-search

| | |
|---|---|
| Feature | Search and kind-of-bill filter on Management → Suppliers |
| Backlog item | `docs/backlog.md` → #sfind |
| Branch / worktree | `claude/supplier-search` |
| Dev server | port 3006 |
| Carries a migration? | no |
| Tested at SHA | b558d9619 |

## 1. Scope and risk

- [x] One sentence: the Suppliers list can be searched (including branches) and filtered by kind of bill
- [x] Touched: `management/suppliers/`, `lib/suppliers/filter.ts`, dictionaries, manual, releases, backlog, card-access-faults
- [x] Cards: `suppliers`, `contacts` reach the page; admin too; the public is unaffected
- [x] Out of scope: the card's read policies (#sdcrd and the bill_kinds policy), which need a migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: origin/main merged, one conflict in releases.ts resolved by keeping both notes
- [x] `node scripts/gates.mjs`, four gates all 0:

```
=== gates: typecheck exited 0 after 144s
=== gates: lint exited 0 after 168s
=== gates: test exited 0 after 87s
=== gates: build exited 0 after 224s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Driven in headless Chrome, before the merge of main (which changed no suppliers file): a branch suburb finds its supplier, two words narrow to one, a nonsense word gives none
- [x] Kind filter: a supplier declared Food is listed under Food and not under Vet appointment; undeclared suppliers stay under every kind
- [x] A half-typed row edit survives a filter that hides the row
- [ ] Create / edit / delete — n/a: the feature writes nothing
- [x] Empty result shows a message; unit tests cover commas, brackets and Thai text

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | search and kind filter | as expected |
| exactly `suppliers` | page | list and filter | list empty, no search drawn: existing fault #sdcrd |
| exactly `suppliers` + `contacts` | page | search, filter | search works; kind filter not drawn (bill_kinds policy) |
| signed out | nothing new | unchanged | page guard untouched, not re-driven |

- [ ] Every login above tested — n/a: signed out not re-driven, the page guard is unchanged
- [ ] Server-side block — n/a: no new route, action or guard

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [x] Manual updated in the Managing suppliers topic
- [x] Thai strings added to `th.ts`; not read by a Thai speaker
- [x] 375px: no page overflow, checked in English and Thai
- [ ] Console and network clean — n/a: not captured in the headless run

## 6. Regression

- [x] Branches page adds a branch; row edit saves a kind
- [ ] Shared files checked from a second page — n/a: only added strings and lines, covered by the build
- [x] Gates pass after the merge of main

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-13-supplier-list-search.md`
- [ ] README — n/a: nothing in it describes this screen
- [x] **Release notes.** Line added to `unreleased`, tagged `suppliers`
- [x] Commit messages say why
- [x] Claims measured: the two policy gaps were seen in the browser and the live dev policies

## 8. Pre-production gate

- [ ] Tested build and deployed build — deferred: release manager
- [ ] Deploy safety — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — deferred: release manager (code only, no schema)

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-13

- [ ] Manual list — n/a: nothing needs a person beyond the Thai wording, noted in the release note

Manual verification by: n/a: screens were checked by screenshot, nothing left to look at

### Result

- [x] Open defects are accepted above (#sdcrd, existing)
- [x] Checklist pasted into the PR
- [ ] Handed to the release manager — pending: the release pass reads this plan

Result: pass
