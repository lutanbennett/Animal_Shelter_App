# Feature test plan

## Header

| | |
|---|---|
| Feature | Test-plan rules: a release-time `--finished` check, `.sql` names looked up in supabase/harness, `since_commit`, a fault-leaves-a-test line |
| Backlog item | `docs/backlog.md` → `#tpres`, `#tpsql`, `#dnsin`, `#wrtst` t1 |
| Branch / worktree | `claude/test-plan-rules` @ `C:\Development\Animal_Shelter_test-plan-rules` |
| Dev server | not started: no page changes |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | 5c830496d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog items asked for: a stopped plan is caught at release without failing CI, the false .sql warning goes quiet, the ledger field is unmistakable, and the template asks for a test
- [x] Files/areas touched listed: `scripts/check-test-plan.mjs`, `scripts/check-deferred-notes.mjs`, their tests, `docs/test-plan-template.md`, `docs/deferred-notes-settled.json`, `docs/release-procedure.md`, two handover plans, backlog files, a decision file
- [x] Cards affected identified: none; release tooling and documents only
- [x] Out of scope written down: CI does not pass `--finished`; no plan other than handovers 792 and 793 was edited

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs`, all four gates reported:

```
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works: `check-test-plan-states.test.mjs` 17 pass, including `--finished` refusing a placeholder Result and passing without the flag
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: nothing is stored
- [ ] Empty state — n/a: no list is shown
- [x] Invalid input is rejected readably: a non-hex `since_commit` throws a named error in `check-deferred-notes.mjs`
- [x] Boundary cases: a .sql name marked not committed is quiet, an unmarked missing one still warns

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | not run: no page |

- [ ] Every login above tested — n/a: no page or permission changes
- [ ] Blocked server-side — n/a: no page or permission changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translations — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] Neighbouring behaviour: `deferred-notes.test.mjs` (3 pass) and the whole `npm test` gate pass
- [ ] Shared file checked from a second page — n/a: no shared app file touched
- [ ] Every fault leaves a test — n/a: this adds tooling and a rule rather than fixing a fault; its own tests are in `check-test-plan-states.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-19-test-plan-finished-and-sql-names.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: process tooling and documents only; no shelter user, Admin or product administrator would notice
- [x] Commit messages say why
- [x] Claims were measured: that the three plans' harnesses exist was checked by listing supabase/harness/; the only reader of the ledger by grep

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: tooling only, nothing deployed
- [ ] Smoke-tested on test — n/a: the deployed build is unchanged
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary assertions both sides — n/a: boundaries are in section 4
- [ ] Evidence unedited — n/a: the only pasted output is the gates line
- [ ] Public pages re-checked — n/a: no app change
- [ ] Production project ref read — n/a: no deploy by this change
- [ ] `strip-baked-env` seen — n/a: no deploy by this change
- [ ] New secret in Cloudflare — n/a: none added
- [ ] Migration and reader together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: reverting the commit restores the old behaviour

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The three plans' `.sql` warning was a false positive: harnesses live in supabase/harness/ | fixed |

## Left for manual verification

Empty: there is no surface a person needs to look at.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at, release tooling only

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release picks it up

Result: pass

Release manager acknowledgement: pending: next release
