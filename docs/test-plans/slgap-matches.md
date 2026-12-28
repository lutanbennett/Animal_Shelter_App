# Feature test plan

## Header

| | |
|---|---|
| Feature | Slip match loader: hold back three wrong matches, move one slip |
| Backlog item | `docs/backlog.md` → #slgap t11, t12 |
| Branch / worktree | `claude/slgap-matches` @ `C:\Development\Animal_Shelter_slgap-matches` |
| Dev server | not started: a command line script, no screen |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 8b6110bed |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the v3 loader never files three known-wrong matches and can move one slip (t12)
- [x] Files/areas touched listed: scripts/load-slip-matches.mjs, scripts/lib/slip-match-sheet.mjs and its test, scripts/lib/env.mjs
- [ ] Cards affected identified — n/a: a script run by hand, no card behaviour changes
- [x] Anything explicitly **out of scope** written down: the production load itself (waits on Lutan's yes)

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branch cut from current origin/main today
- [x] `node scripts/gates.mjs`:

```
=== gates: typecheck exited 0 after 135s
=== gates: lint exited 0 after 216s
=== gates: test exited 0 after 159s
=== gates: build exited 0 after 433s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] apply-migrations status — n/a: no migration
- [ ] apply-migrations dry-run — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: read-only dry run on production gave counts and found the one slip to move
- [x] Data persists: applied to production with Lutan's yes; a second dry run found nothing left to write and the move done
- [x] Create / edit / delete all exercised: one insert and one move on production; nothing deletes
- [ ] Empty state — n/a: no screen
- [x] Invalid input is rejected with a readable message: unknown MATCH text and unmovable moves are reported, covered by unit tests
- [x] Boundary cases checked: held-back bill, already moved, missing bill id, slip on both bills (unit tests)

### Role access matrix

- [ ] Every login above tested — n/a: no page or card, a script using the management API
- [ ] A login without access is blocked server-side — n/a: no new server surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no screen
- [ ] Manual — n/a: no screen
- [ ] Translations — n/a: no screen
- [ ] Mobile viewport — n/a: no screen
- [ ] Browser console — n/a: no screen
- [ ] Network — n/a: no screen

## 6. Regression

- [x] The pages nearest the change still work: no pages; the other loaders call loadEnv with one argument, unchanged behaviour
- [ ] Shared file touched checked from a second page — n/a: env.mjs change is an optional argument defaulting to the old path
- [x] **Every fault leaves a test.** scripts/lib/slip-match-sheet.test.mjs (held-back bill, move)
- [ ] Nothing merged from `main` during `sync` — n/a: no sync merge was needed

## 7. Documentation

- [x] Backlog item ticked: t11 and t12, after the production load
- [x] Non-obvious design choices added in docs/decisions/2026-12-28-slip-loader-held-back-matches-and-move.md
- [ ] README still accurate — n/a: README does not describe this script
- [ ] **Release notes.** — n/a: a script; no user-visible change until data is loaded by hand
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Production smoke — deferred: release manager

## Defects

None.

## Sign-off

Automated checks by: Claude  Date: 2026-12-28
Manual verification by: n/a: no screen; Lutan approves the counts before the load
Result: pass
