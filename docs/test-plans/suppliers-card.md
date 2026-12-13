# Test plan: suppliers card, dev measurement (#sdcrd)

## Header

| | |
|---|---|
| Feature | Measure what the Suppliers card can do, and propose the policy change |
| Backlog item | `docs/backlog.md` → #sdcrd, task t1 (dev half) |
| Branch / worktree | `claude/suppliers-card` @ `C:\Development\Animal_Shelter_suppliers-card` |
| Dev server | port 3010 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | 4343e08ee |

## 1. Scope and risk

- [x] Change is described in one sentence: documents what each card can read and edit of a supplier on dev; t1's production half stays open
- [x] Files touched: one decision file, `docs/backlog-tasks.json`, this plan
- [x] Cards affected identified in the decision file; no behaviour changes
- [x] Out of scope written down: the migration (t2) and production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date
- [x] `node scripts/gates.mjs --all`

```
=== gates: typecheck exited 0 after 173s
=== gates: lint exited 0 after 213s
=== gates: test exited 0 after 115s
=== gates: build exited 0 after 273s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Rollback harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

The checks here are the measurement itself; its results, refusals included, are in the decision file.

- [ ] Happy path works end to end — n/a: no change; the card alone is measured as broken
- [ ] Data persists — n/a: nothing changed in the app
- [ ] Create / edit / delete — n/a: nothing changed (create, edit and archive were pressed for the measurement)
- [ ] Empty state — n/a: no change
- [ ] Invalid input — n/a: no change
- [ ] Boundary cases — n/a: no change

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `suppliers` | list, new form | list, pages and add | empty list, 404s, add refused (the fault) |
| `suppliers` + `record_delivery` | list, branches | edit works | edit and archive refused |
| `suppliers` + `contacts` | list, branches | edit works | edit works, through `contacts.directory` |

- [ ] Every login above tested — n/a: admin and signed out not measured, outside the question; the three card sets were
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [ ] Manual — n/a: unchanged
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI change
- [ ] Console — n/a: no UI change
- [ ] Network — n/a: no UI change

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared files — n/a: none touched
- [ ] Nothing from `main` broken — n/a: documents only

## 7. Documentation

- [ ] Backlog item ticked — n/a: t1's production half and t2 are open; t1's text updated
- [x] Decision file added
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nobody would notice, documents only
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded — n/a: nothing to deploy
- [ ] Deployed SHA matches — n/a: nothing to deploy
- [ ] Deployed to test — n/a: documents only
- [ ] Smoke test on test — n/a: documents only
- [ ] Timezone — n/a: no dates
- [ ] Boundary assertions — n/a: no logic
- [ ] Evidence unedited — n/a: results summarised in the decision file, no tool table pasted
- [ ] Public pages — n/a: untouched
- [ ] Deploy ref line — n/a: documents only
- [ ] strip-baked-env — n/a: documents only
- [ ] New secrets — n/a: none
- [ ] Migration and reading code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: nothing deployed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The Suppliers card cannot read, add or edit a supplier by itself | deferred to backlog: #sdcrd t2 |

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-13

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at, documents only

### Result

- [x] Open defects are accepted above
- [ ] Checklist pasted into the PR — n/a: the plan file is in the PR diff
- [ ] Handed to the production release manager — n/a: documents only

Result: pass with accepted defects

Release manager acknowledgement: n/a: documents only
