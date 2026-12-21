# Feature test plan: tap-page-review

## Header

| | |
|---|---|
| Feature | tap-page-review: drive the tapped-card page signed out, record the field table, ask four questions |
| Backlog item | `docs/backlog.md` → #tapvw (task t3) |
| Branch / worktree | `claude/tap-page-review` @ `C:\Development\Animal_Shelter_tap-page-review` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see the PR itself |
| Tested by / date | Claude, 2026-12-21 |
| Carries a migration? | no |
| Tested at SHA | HEAD of this branch when the PR opened |

## 1. Scope and risk

- [x] Change is described in one sentence: a documentation-only review of `/r/<code>` driven signed out, with the field table and questions
- [x] Files touched: `docs/decisions/2026-12-18-tapvw-mask-and-tap-page-review.md`, `docs/backlog-tasks.json`, this plan; no code
- [x] Cards affected: none; signed-out public is the subject (read only), admin not affected
- [x] Out of scope: any change to the page or the view (nothing was plainly wrong)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ran; the diff is documents only so every gate was skipped by design:

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: the page was driven signed out for an ordinary, a dead and an adopted fixture resident
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: no write path
- [x] Empty state: residents with no photo or approved text render sensibly
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no code changed

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | /r/R-9501, /r/CP-DEATH, /r/R-9505 | public card only | as expected |

- [x] Every login above tested
- [ ] Blocked server-side — n/a: the page is public by design, the view limits fields

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI change
- [ ] Manual updated — n/a: no UI change
- [ ] Translatable strings — n/a: no UI change
- [ ] Mobile viewport — n/a: no UI change
- [ ] Console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared file loaded — n/a: no shared file touched
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` (nothing merged)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the story's tasks are in `docs/backlog-tasks.json`, t3 ticked and t5 added there; item stays open on t5
- [x] Design record: the `driven` section added to the 2026-12-18 decision file
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: the page did not change, nobody would notice
- [x] Commit messages say why
- [x] Claims were measured: the table comes from pages actually driven and from the page code

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates derived
- [ ] Boundary or banding assertions — n/a: no boundary change
- [x] Evidence pasted is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no page change
- [ ] Deploy target line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: documents only, revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-21

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at; no page changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the PR
- [ ] Handed to the release manager — n/a: documents only

Result: pass

Release manager acknowledgement: pending: release pass
