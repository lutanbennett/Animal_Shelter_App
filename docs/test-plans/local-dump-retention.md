# Test plan: local-dump-retention

## Header

| | |
|---|---|
| Feature | `backup.mjs --local` names dumps past the retention and deletes none |
| Backlog item | `docs/backlog.md` → `#bkprn` |
| Branch / worktree | `claude/local-dump-retention` |
| Dev server | not used: a command-line script |
| PR | this one |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 36d8b373d |

## 1. Scope and risk

- [x] After a `--local` backup the script names dumps beyond the newest three and removes nothing, as the item asked
- [x] Files touched: `scripts/backup.mjs`, `scripts/lib/local-dump-report.mjs`, its test, `README.md`, docs
- [ ] Cards affected identified — n/a: operator script, no card, login or public page involved
- [x] Out of scope: deleting, uploading a `--local` dump, and the `--local-copy` pruning

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit codes 0

```
=== gates: typecheck exited 0 after 75s
=== gates: lint exited 0 after 164s
=== gates: test exited 0 after 75s
=== gates: build exited 0 after 256s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Whole section — n/a: no migration

## 4. Functional checks

- [x] Happy path: real `backup.mjs --local` against a scratchpad folder of fabricated names, `pg_dump` stubbed (no database password for dev on this machine), output below
- [x] Data persists: every fabricated file was still there afterwards
- [ ] Create / edit / delete — n/a: the feature only reads names; nothing is edited or deleted
- [x] Empty state: fewer than, and exactly, the retention print nothing (test), and fewer was also run end to end
- [ ] Invalid input — n/a: no new argument or input
- [x] Boundary cases: more, exactly, fewer, empty folder, non-matching names, another environment's dump (`scripts/local-dump-report.test.mjs`)

Output of the end-to-end run (scratchpad folder path shortened to `<folder>`):

```
Wrote lannacare-test-2026-12-08T1226Z.dump.age, encrypted for 1 recipient(s) (0.00 MB)
Kept locally in <folder>; not uploaded (--local).
Prunable local dump, NOT deleted: lannacare-test-2026-12-02T0900Z.dump.age (6 days old, beyond the newest 3, in <folder>)
Prunable local dump, NOT deleted: lannacare-test-2026-12-01T0900Z.dump.age (7 days old, beyond the newest 3, in <folder>)
Nothing was removed; delete by hand if you want the space.
```

### Role access matrix

- [ ] Every login above tested — n/a: no page or server action
- [ ] Blocked server-side — n/a: no page or server action

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: operator tooling, not in the shelter manual
- [ ] Translatable strings — n/a: console output of an operator script
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] `--local` outside-repo refusal still holds (`scripts/backup-path-guard.test.mjs`, in the test gate)
- [ ] Shared UI file checked — n/a: none touched
- [x] Nothing merged from `main` during `sync`: already up to date

## 7. Documentation

- [x] Backlog item ticked on this branch and its waiting tag removed
- [x] Decision in `docs/decisions/2026-12-08-local-dump-retention.md`
- [x] `README.md` updated
- [ ] **Release notes.** — n/a: operator tooling, no shelter user or Admin would see anything
- [x] Commit messages say why
- [x] Claims were measured: the behaviour described is what the test and the run showed

## 8. Pre-production gate

- [ ] Deploy checks — n/a: a script run from the operator's checkout, in no deployed build

## Defects found

None.

## Left for manual verification

Nothing. His real backup folder was deliberately not looked at.

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] No open defects
- [ ] Checklist pasted into the PR — n/a: the PR carries this file itself
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass
