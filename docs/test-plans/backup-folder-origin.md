# Feature test plan: backup folder invention (#bkwho)

## Header

| | |
|---|---|
| Feature | backup.mjs refuses to make a Drive backup folder; reach check finds dumps outside the monitored one |
| Backlog item | `docs/backlog.md` → #bkwho |
| Branch / worktree | `claude/backup-folder-origin` @ `C:DevelopmentAnimal_Shelter_backup-folder-origin` |
| Dev server | not used |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | a36b08a2a |

## 1. Scope and risk

- [x] Change described: a missing Backups folder is refused unless a flag says otherwise, and the writer of the 5 December copy is recorded
- [x] Files: scripts/backup.mjs, scripts/lib/backup-folder.mjs, scripts/check-backup-reach.mjs, scripts/check-backup-folder.mjs, one test, README, docs
- [x] Cards affected: none; no app behaviour changes, admin and the public are unaffected
- [x] Out of scope: the Drive move scripts still copy dumps found in a source tree

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 29s
=== gates: lint exited 0 after 178s
=== gates: test exited 0 after 65s
=== gates: build exited 0 after 87s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 4. Functional checks

- [x] Existing folder used, missing folder refused, flag creates it: unit tests against a stand-in Drive client
- [ ] Data persists on reload — n/a: operator script, no UI surface
- [ ] Create / edit / delete — n/a: nothing is deleted or moved; creation is covered by the unit tests
- [ ] Empty state — n/a: operator script, no UI surface
- [x] A missing folder gives a readable refusal naming the setting and the consequence
- [ ] The outside-the-folder listing in check-backup-reach.mjs against a real Drive — pending: a run with the backup token from the main checkout; this worktree reports NOT CHECKED
- [ ] Every login tested — n/a: operator script, no UI surface
- [ ] Server-side access block — n/a: operator script, no UI surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: operator script, no UI surface
- [ ] Manual — n/a: operator script, no UI surface
- [ ] Translatable strings — n/a: operator script, no UI surface
- [ ] Mobile viewport — n/a: operator script, no UI surface
- [ ] Browser console — n/a: operator script, no UI surface
- [ ] Network — n/a: operator script, no UI surface

## 6. Regression

- [x] check-backup-folder.mjs and the backup path-guard tests pass
- [x] The shared resolver the status tile imports is unchanged; build and typecheck pass
- [x] Nothing merged from main: the branch was already up to date

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file docs/decisions/2026-12-08-backup-folder-invention.md
- [x] README updated
- [ ] **Release notes.** — n/a: operator tooling, no user-visible change
- [x] Commit messages say why
- [x] Claims measured: the writer comes from the move's own id map; the worktree --env production behaviour is labelled as read from code

## 8. Pre-production gate

- [ ] Deploy checks — n/a: scripts only; nothing in the app build changes behaviour

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Drive move scripts copy old dumps along with a tree | for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | `node scripts/check-backup-reach.mjs --env production` | main checkout |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, except the live Drive read marked pending
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [ ] The manual list above was checked by a person — pending: the live reach check

Manual verification by: pending: the live reach check from the main checkout

### Result

- [x] Open defects are listed above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own diff
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
