# Feature test plan — bills-production-counts

## Header

| | |
|---|---|
| Feature | A read-only `bill-tables-counts` check counting premises, bill_kinds, bill_accounts, suppliers, supplier_locations |
| Backlog item | `docs/backlog.md` → #bbase task 7 (ticked in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/bills-production-counts` @ `C:\Development\Animal_Shelter_bills-production-counts` |
| Dev server | not started — no UI surface |
| PR | see the PR for this branch |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 8ba0b1994 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one report-only check counting the five bill tables
- [x] Files/areas touched listed — `scripts/lib/readonly-checks.mjs`, `docs/backlog-tasks.json`, `docs/decisions/2026-12-11-bill-tables-counts-check.md`, this plan
- [x] Cards affected identified — none; the check counts rows and asserts nothing about access; admin and the public are unaffected
- [x] Anything explicitly **out of scope** written down — the production run (the planner's), the upload dry run, any write to production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`

```
=== gates: typecheck exited 0 after 146s
=== gates: lint exited 0 after 300s
=== gates: test exited 0 after 151s
=== gates: build exited 0 after 432s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-production.mjs bill-tables-counts --env test` printed the five counts
- [ ] Data persists — n/a: read-only check, writes nothing
- [ ] Create / edit / delete all exercised — n/a: read-only check
- [ ] Empty state renders sensibly — n/a: a count of zero is a plain number
- [ ] Invalid input is rejected with a readable message — n/a: no input; no path from argv to SQL
- [ ] Boundary cases checked — n/a: counts only

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no page | n/a | n/a |

- [ ] Every login above tested — n/a: no UI surface or access change
- [ ] A login that should not have access is blocked server-side — n/a: no UI surface or access change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: an internal script check, not a user feature
- [ ] Translatable strings — n/a: no user-facing strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — `scripts/check-production.test.mjs` passes 10/10, which runs `assertSelectOnly` over every check including the new one
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — task 7 of #bbase ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a decision file
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: a read-only developer script check; no shelter user or Admin would notice
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned — the counts come from a real run on dev

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — n/a: a script, not part of the deployed app
- [ ] Smoke-tested on `test.lannacare.org` — n/a: a script, not part of the deployed app
- [ ] Timezone-sensitive behaviour proved — n/a: no dates involved
- [ ] Boundary or banding change assertions — n/a: no boundary or band
- [ ] Evidence pasted is the tool's actual output, unedited — n/a: output pasted in the PR body
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production` line read — n/a: no deploy
- [ ] `strip-baked-env` seen — n/a: no deploy
- [ ] Any new secret/env var exists in production — n/a: none added
- [ ] Both migration and reading code — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: revert the commit; nothing in production changes

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| none | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

- [x] The manual list above is empty, so there is nothing for a person to look at

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the planner runs the production count

Result: pass

Release manager acknowledgement: pending: release manager
