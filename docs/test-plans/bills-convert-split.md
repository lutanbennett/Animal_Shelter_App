# Feature test plan

## Header

| | |
|---|---|
| Feature | bills-convert-split: `--only general\|utility` on the bills converter |
| Backlog item | `docs/backlog.md` → #bbase task 1 |
| Branch / worktree | `claude/bills-convert-split` @ `C:\Development\Animal_Shelter_bills-convert-split` |
| Dev server | n/a: offline script |
| PR | see the PR |
| Tested by / date | Claude, 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 9e96ff1be |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the converter takes --only general|utility to write one of the two uploads
- [x] Files/areas touched listed: scripts/bills-import-convert.mjs, its test, docs/backlog-tasks.json, one decision file
- [x] Cards affected identified: none, an offline script with no card, admin or public surface
- [x] Out of scope written down: schema flag, dispositions, supplier queue, photographs (other streams)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 338s
=== gates: test — npm test
=== gates: test exited 0 after 185s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: real file run with each value and with none; 977 general, 156 utility, 1133 together
- [ ] Data persists — n/a: writes files only, no stored data
- [ ] Create / edit / delete — n/a: no records
- [x] Empty state: a value that matches nothing writes only the header (unit test for the other kind)
- [x] Invalid input rejected readably: a bad --only value prints usage and exits 2, tested by hand
- [x] Boundary cases: TOTAL row stays dropped, not counted as held back

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | n/a: offline script | n/a | n/a |

- [ ] Every login above tested — n/a: no UI or server surface
- [ ] Blocked server-side — n/a: no UI or server surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: developer script
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] Nearest code still works: the nine existing converter tests pass unchanged
- [ ] Shared file check — n/a: no shared file touched
- [x] Nothing merged from main during sync was broken: gates pass after sync

## 7. Documentation

- [ ] Backlog item ticked in docs/backlog.md — n/a: only task 1 of #bbase is done, so the task is ticked in docs/backlog-tasks.json and the item stays open
- [x] Design choices in docs/decisions/2026-12-11-bills-convert-only-flag.md
- [ ] README — n/a: not affected
- [ ] **Release notes.** n/a: a developer script, no user would notice
- [x] Commit messages say why
- [x] Claims were measured: counts come from the real run, not reasoning

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone — deferred: release manager
- [ ] Boundary assertions — deferred: release manager
- [ ] Evidence unedited — deferred: release manager
- [ ] Public pages — deferred: release manager
- [ ] Production deploy line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — deferred: release manager
- [ ] Migration ordering — deferred: release manager
- [ ] Production dry-run — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager
- [ ] Rollback — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | first version used process.exit, failed lint's exit check | fixed in the next commit |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

- [x] The manual list above is empty, so nothing is being signed for

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: not a release

Result: pass
