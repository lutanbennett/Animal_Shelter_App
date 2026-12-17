# Feature test plan

## Header

| | |
|---|---|
| Feature | Scripts resolve their shelter by key, and stop on an unknown one |
| Backlog item | `docs/backlog.md` → #uatrf t14 |
| Branch / worktree | `claude/uatrf-shelter-id` @ `C:\Development\Animal_Shelter_uatrf-shelter-id` |
| Dev server | n/a, scripts only |
| PR | this one |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | afb77e019 |

## 1. Scope and risk

- [x] Change in one sentence: operator scripts look their shelter up (by `SHELTER_KEY` or id) and stop when the database does not hold it
- [x] Files: `scripts/lib/shelter-env.mjs` and its test, nine scripts that call it, one decision file, `docs/backlog-tasks.json`
- [ ] Cards affected identified — n/a: no card, page or permission changes; command-line scripts only
- [x] Out of scope: the env files themselves, the refresh copy, the runbook (#uatrf t6), test-only harness scripts

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 18s
=== gates: lint exited 0 after 181s
=== gates: test exited 0 after 91s
=== gates: build exited 0 after 69s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: `DEV_SHELTER_KEY=lanna` resolved on dev and `move-partner-friends.mjs` ran (exit 0); the REST lookup used in CI resolved too
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: no data changes
- [ ] Empty state — n/a: no UI
- [x] Invalid input: wrong id and unknown key on dev each stop with a message naming it and the environment, exit 2
- [x] Boundary: nothing set asks the database nothing; a stale id with a good key uses the key (unit tests)

### Role access matrix

- [ ] Every login tested — n/a: no page or permission changes
- [ ] Server-side block — n/a: no page or permission changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no user-facing change
- [ ] Translations — n/a: no strings in the app
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] `check-public-views.mjs` on dev: 717 assertions, all ok; every changed script passes `node --check`
- [x] Read-only UAT resolution from the main checkout: the configured `SHELTER_ID` exists and `SHELTER_KEY=lanna` resolves to the same id. Nothing written; production not read
- [x] Nothing from `main` broken by this branch (gates after sync)

## 7. Documentation

- [x] Backlog task ticked on this branch
- [x] Design choices in `docs/decisions/2026-12-17-script-shelter-by-key.md`
- [x] `README.md` still accurate (it does not describe the shelter id variables)
- [ ] **Release notes.** — n/a: operator scripts only; nothing appears, moves or disappears in the app
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested build, deployed build and deploy safety — n/a: no Worker or app code changes, nothing to deploy
- [ ] Migration ordering — n/a: no migration
- [x] Rollback: revert the PR; nothing deployed or migrated

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Stopping with `process.exit` straight after the lookup crashed libuv on Windows (exit 127) | fixed, exit 2 three times running |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] The manual list above is empty — n/a: nothing to look at

Manual verification by: n/a: command-line scripts only, nothing for a person to look at

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
