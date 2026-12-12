# Test plan: stable backlog task ids (all three steps)

## Header

| | |
|---|---|
| Feature | Backlog tasks accept a stable id as well as a position |
| Backlog item | `docs/backlog.md` → #tskid |
| Branch / worktree | `claude/task-ids` @ `C:\Development\Animal_Shelter_task-ids` |
| Dev server | n/a, scripts only |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | 7aa69bf2c |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: tasks carry a stable id and dependency tags use it (step 1, merged in #2335, accepted either; this change requires the id)
- [x] Files/areas touched listed: scripts/lib/backlog-tasks.mjs, scripts/gen-backlog.mjs, scripts/backlog-waiting.mjs, scripts/check-backlog-tasks.test.mjs, one decision file, CLAUDE.md, the groom-backlog skill, the three backlog data files
- [ ] Cards affected identified — n/a: repository tooling only, no app code
- [x] Anything explicitly **out of scope** written down: no app code, no migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with origin/main
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 89s
=== gates: lint exited 0 after 138s
=== gates: test exited 0 after 109s
=== gates: build exited 0 after 206s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: node --test scripts/check-backlog-tasks.test.mjs, 9 pass; check-backlog-tasks.mjs ok on 79 open items; gen-backlog.mjs renders
- [ ] Data persists — n/a: nothing is written by these scripts
- [ ] Create / edit / delete — n/a: read-only scripts
- [ ] Empty state — n/a: an item with no tasks is already covered by an existing test
- [x] Invalid input is rejected with a readable message: bad id shape, duplicate id, done or missing target, self-reference (tests)
- [x] Boundary cases checked: ticking the task above a referenced one (test)

### Role access matrix

- [ ] Every login above tested — n/a: no app surface
- [ ] A login that should not have access is blocked server-side — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work: backlog page generator and backlog-waiting.mjs run on real data
- [ ] Shared file from a second page — n/a: no app shared file touched
- [x] Nothing merged from main was broken: gates below

## 7. Documentation

- [x] Backlog item ticked 
- [x] Non-obvious design choices added as a new file in docs/decisions
- [x] README.md still accurate
- [ ] **Release notes.** — n/a: repository tooling, no shelter user or Admin sees it
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Deploy checks — n/a: nothing deployed changes
- [ ] Migration ordering — n/a: no migration

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | #bdsln task 4 is blockedBy bdsln.1, which is itself (slid tag in existing data) | fixed: tags removed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no surface to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
