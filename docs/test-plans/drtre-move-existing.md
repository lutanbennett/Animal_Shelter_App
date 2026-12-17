# Feature test plan

## Header

| | |
|---|---|
| Feature | Script to move the old Drive folders into the new tree and rename existing files |
| Backlog item | `docs/backlog.md` → #drtre t11 (folders), t13 |
| Branch / worktree | `claude/drtre-move-existing` @ `C:\Development\Animal_Shelter_drtre-move-existing` |
| Dev server | n/a, a script with no UI |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | b1052f021 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/drive-move-existing.mjs`, `scripts/lib/drive-move-existing.mjs`, its test, docs
- [ ] Cards affected identified — n/a: no app code, no card changes
- [x] Out of scope: the procedure-types merge (now t14), upload paths, platform files, Buddhist dates

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 8s
=== gates: lint exited 0 after 91s
=== gates: test exited 0 after 58s
=== gates: build exited 0 after 54s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: dev dry run, then `--apply` (236 steps, exit 0)
- [x] Data persists: a second run says "Nothing to do"
- [ ] Create / edit / delete — n/a: a move-and-rename script
- [x] Empty state: the second run prints zero totals
- [x] Invalid input: `--apply` without the matching `--confirm` is refused by the code path; no date or a Buddhist year is left alone (unit test)
- [x] Boundary cases: name collisions, a deceased resident, a folder a row points at, a failed run's leftover row (unit tests)
- [x] Stored Drive ids: `check-drive-ids.mjs --env dev --shelter lanna` gives identical output before and after the apply (332 resolve, 14 gone both times, all dev fixtures)

### Role access matrix

- [ ] Every login above tested — n/a: no page or action changes
- [ ] A login without access is blocked server-side — n/a: a script run with the service token from a checkout

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translations — n/a: no user strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [ ] Nearest pages still work — n/a: no app code changed
- [ ] Shared files checked from a second page — n/a: no shared file changed
- [x] Nothing merged from `main` during `sync` was broken (already up to date)

## 7. Documentation

- [ ] Backlog item ticked — n/a: the story stays open until the production run; its tasks are updated
- [x] Decision file `docs/decisions/2026-12-17-drive-move-existing.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing changes for anyone until the script is run on production
- [x] Commit messages say why
- [x] Claims were measured: the counts above are from the dev runs

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: planner
- [ ] Deployed SHA matches — n/a: nothing to deploy, a script run from the main checkout
- [ ] Deployed to test and smoke-tested — n/a: nothing to deploy
- [ ] Timezone behaviour — n/a: the one derived date (upload day) is converted to Bangkok in the script
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is the tool's own output — n/a: the dry-run lists carry file names and stay out of a public repo
- [ ] Public pages re-checked — n/a: no page changes
- [ ] Deploy safety lines — n/a: no deploy
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: no deploy; a Drive move is undone by moving back, and ids do not change

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | First dev dry run typed every file "Bill" (`purpose` defaults to `bill`) | fixed, with a test |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan reads the production dry-run list before any `--apply` | planner's run |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's read of the production dry run

Manual verification by: pending: Lutan's read of the production dry run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's files
- [ ] Handed to the production release manager — n/a: no release step, the planner runs the script

Result: pass

Release manager acknowledgement: n/a: no release
