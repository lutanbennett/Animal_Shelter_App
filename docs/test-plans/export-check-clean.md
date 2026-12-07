# Test plan: export-check-clean

## Header

| | |
|---|---|
| Feature | The shelter export's leak guard passes, and runs in lint |
| Backlog item | `docs/backlog.md` → #locwv, #xchkf |
| Branch / worktree | `claude/export-check-clean` |
| Dev server | none: no page changes |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | a9d164c44 |

## 1. Scope and risk

- [x] Change is described in one sentence: record the unscoped table, narrow the CLI patterns, run the check in lint
- [x] Files touched: `docs/tenancy-shared-tables-registry.json`, `scripts/check-shelter-export.mjs`, `package.json` (lint), backlog, decision
- [ ] Cards affected identified — n/a: no card, page or access rule changes
- [x] Out of scope: the export itself; `scripts/shelter-export.mjs` is unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` (run with `--all`)

```
=== gates: typecheck exited 0 after 275s
=== gates: lint exited 0 after 338s
=== gates: test exited 0 after 216s
=== gates: build exited 0 after 486s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: `check-shelter-export.mjs` exits 0 on the branch
- [x] Fails when it should, exit 1 each time, file restored after: the new record deleted from the registry; an interpolated `shelter_id = '...'` added to the CLI; a literal `shelter_id = 1` added to the CLI
- [x] `check-tenancy-shared-tables.mjs` against dev: UNRECORDED and exit 1 before, exit 0 after
- [ ] Data persists, create/edit/delete, empty state, invalid input, boundaries — n/a: no UI or data change

### Role access matrix

- [ ] Every login tested — n/a: no page or access rule changes
- [ ] Blocked login refused server-side — n/a: no page or access rule changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: nothing a user does changes
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] The rest of the lint chain still passes with the new step in it
- [ ] Shared file loaded from a second page — n/a: no app file touched
- [x] Nothing merged during `sync` was broken: gates run after the sync

## 7. Documentation

- [x] Backlog items ticked on this branch
- [x] Decision file `docs/decisions/2026-12-07-export-check-clean.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a check and a registry entry; nobody using the app would notice
- [x] Commit messages say why
- [x] Claims were measured: the nightly failures were read from the run log

## 8. Pre-production gate

- [ ] Tested build, deployed build and deploy safety — n/a: nothing deployed changes
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: revert the commit; nothing runs in production

## Defects found

None in the export itself.

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] No open defects
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
