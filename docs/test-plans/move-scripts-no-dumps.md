# Test plan: the Drive move scripts skip database dumps

## Header

| | |
|---|---|
| Feature | Drive move scripts no longer copy database dumps |
| Backlog item | `docs/backlog.md` → `#mvdmp` (copying half) |
| Branch / worktree | `claude/move-scripts-no-dumps` |
| Dev server | not started: no app surface |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 0aa7574d5 |

## 1. Scope and risk

- [x] Change in one sentence: both move scripts list through one shared walk that sets database dumps aside and says so
- [x] Areas: the two drive-move scripts, scripts/lib/drive-move-guards.mjs and its test, docs
- [x] Cards affected: none; operator tooling, no app code. Admin and the public unaffected
- [x] Out of scope: counting existing copies, drive-copy-tree.mjs, drive-partition-tree.mjs

## 2. Automated gates

- [x] worktree.mjs sync: already up to date
- [x] gates.mjs, exit codes below

```
=== gates: typecheck exited 0 after 138s
=== gates: lint exited 0 after 202s
=== gates: test exited 0 after 103s
=== gates: build exited 0 after 461s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] --status reviewed — n/a: no migration
- [ ] --dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: the real walkTree over a fixture tree copies the photo and sets the dump aside (unit test). No move was run against Drive
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: the change only copies less
- [x] Empty case: no dumps prints no skip lines (test)
- [ ] Invalid input — n/a: no new input or flag
- [x] Boundaries: renamed twin, plaintext .dump, upper case, and names that are not dumps (test)
- [x] Guard bites: breaking either script's use of walkTree, or the skip itself, turned the test red

### Login access matrix

- [ ] Every login tested — n/a: no page or server action
- [ ] Blocked server-side — n/a: no page or server action

## 5. Cross-cutting

- [ ] Nav entry — n/a: no app surface
- [ ] Manual — n/a: no app surface
- [ ] Translatable strings — n/a: no app surface
- [ ] Mobile viewport — n/a: no app surface
- [ ] Browser console — n/a: no app surface
- [ ] Network — n/a: no app surface

## 6. Regression

- [x] Existing drive-move guard tests still pass; both scripts pass node --check
- [ ] Shared file seen from a second page — n/a: no app shared file touched
- [x] Nothing came in from main at sync

## 7. Documentation

- [x] Backlog head rewritten; item left open for the count
- [x] Decision file docs/decisions/2026-12-08-move-scripts-skip-dumps.md
- [x] README still accurate
- [ ] **Release notes.** — n/a: operator tooling, no user-visible change
- [x] Commit messages say why
- [x] Claims measured: the map figures were read from the files; the count itself is recorded as not done

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main — n/a: operator script run by hand, nothing is deployed
- [ ] Deployed SHA matches — n/a: operator script run by hand, nothing is deployed
- [ ] Deployed to test — n/a: operator script run by hand, nothing is deployed
- [ ] Smoke test — n/a: operator script run by hand, nothing is deployed
- [ ] Timezone behaviour — n/a: operator script run by hand, nothing is deployed
- [ ] Boundary band — n/a: operator script run by hand, nothing is deployed
- [ ] Evidence unedited — n/a: operator script run by hand, nothing is deployed
- [ ] Public pages — n/a: operator script run by hand, nothing is deployed
- [ ] Production ref line — n/a: operator script run by hand, nothing is deployed
- [ ] strip-baked-env line — n/a: operator script run by hand, nothing is deployed
- [ ] New secrets — n/a: operator script run by hand, nothing is deployed
- [ ] Migration with code — n/a: operator script run by hand, nothing is deployed
- [ ] Production dry-run — n/a: operator script run by hand, nothing is deployed
- [ ] Backup before destructive migration — n/a: operator script run by hand, nothing is deployed
- [ ] Apply plan — n/a: operator script run by hand, nothing is deployed
- [ ] Rollback position — n/a: revert the commit; nothing is deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | First commit carried an invalid regex in the new test | fixed in the next commit |

## Left for manual verification

Nothing. The count of existing copies is the planner's half of the item, not a check of this change.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing ticked that was not executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-08

### Manual verification

- [x] The manual list is empty

Manual verification by: n/a: operator tooling, nothing for a person to look at

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
