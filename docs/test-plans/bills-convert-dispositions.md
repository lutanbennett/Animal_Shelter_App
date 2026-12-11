# Feature test plan

## Header

| | |
|---|---|
| Feature | bills converter dispositions (named / untagged / no name on receipt) |
| Backlog item | `docs/backlog.md` → `#bbase` task 3 (converter half) |
| Branch / worktree | `claude/bills-convert-dispositions` @ `C:\Development\Animal_Shelter_bills-convert-dispositions` |
| Dev server | n/a: a command-line script, no page |
| PR | pending: number known once opened |
| Tested by / date | Claude, 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 29098c953 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the converter marks "no name on receipt" rows from the supplier map and writes a sidecar file; it never emits the flag with a supplier
- [x] Files/areas touched listed: `scripts/bills-import-convert.mjs`, its test, a decision file, `docs/backlog-tasks.json`
- [ ] Cards affected identified — n/a: a script run by hand, no card gates it and no page changes
- [x] Out of scope written down: the importer reading the sidecar, the bills-list filter and the inbox tickbox (other streams), and all of `src/`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 166s
=== gates: test exited 0 after 106s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: run over the real file in `.local/`, 977 general bills, 0 named, 0 flagged, 977 untagged with the map unfilled (counts only)
- [ ] Data persists — n/a: the script writes files, nothing is stored
- [ ] Create / edit / delete — n/a: no records are created
- [x] Empty state: a blank supplier-name cell stays untagged, pinned by test
- [x] Invalid input is rejected with a readable message: the marker with a supplier location throws, pinned by test
- [x] Boundary cases checked: marker in any case, blank cell, a row with no Location text

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | a local script, no login | n/a | n/a |

- [ ] Every login above tested — n/a: no login reaches a script
- [ ] A login that should not have access is blocked — n/a: no page or route

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: a script, no user-facing screen
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The nearest code still works: the other twelve tests in `scripts/bills-import-convert.test.mjs` pass unchanged
- [ ] Any shared file touched — n/a: only the converter and its test were edited
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked: `#bbase` task 3 in `docs/backlog-tasks.json`, plus a follow-up task for the importer
- [x] Non-obvious design choices added: `docs/decisions/2026-12-11-bills-convert-dispositions.md`
- [ ] `README.md` still accurate — n/a: it does not mention the converter
- [ ] **Release notes.** n/a: a script a developer runs by hand; no shelter user, Admin or product administrator would see anything change
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned: counts came from running the converter on the real file

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: a script, nothing is deployed
- [ ] Smoke-tested on test — n/a: a script, nothing is deployed
- [ ] Timezone-sensitive behaviour — n/a: no new date logic
- [ ] Boundary or banding change — n/a: no threshold or band
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is the run's own output
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — n/a: nothing is deployed
- [ ] `strip-baked-env` seen — n/a: nothing is deployed
- [ ] New secret or env var — n/a: none added

### Migration ordering

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: reverting the PR is the whole rollback; nothing deploys and nothing migrates

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| none | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no screen or page, only a script run by hand

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this plan
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: at release time
