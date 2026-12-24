# Test plan: mdryr-dev-compare

## Header

| | |
|---|---|
| Feature | Dev compared with seven edited migrations, checksums re-recorded |
| Backlog item | `docs/backlog.md` → #mdryr t5 |
| Branch / worktree | `claude/mdryr-dev-compare` @ `C:\Development\Animal_Shelter_mdryr-dev-compare` |
| Dev server | n/a: no dev server needed |
| PR | see PR |
| Tested by / date | Claude, 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | ddaf1cb21 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: dev's live objects were compared with seven edited migrations, brought into line, checksums re-recorded
- [x] Files/areas touched listed: dev database objects and `schema_migrations` only; repo gets `docs/decisions/2026-12-24-dev-migration-drift.md` and `docs/backlog-tasks.json`
- [ ] Cards affected identified — n/a: no code or card behaviour changed in the repo
- [x] Out of scope written down: 0598, 0602, 0607 also differ on dev; production and UAT untouched

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: ran, docs-only branch
- [x] `node scripts/gates.mjs` closing lines, as printed (docs-only diff, so every gate is skipped by design):

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration added
- [x] `node scripts/apply-migrations.mjs --status` reviewed before and after: seven checksums no longer differ
- [ ] `--dry-run` reviewed — n/a: nothing pending was applied
- [ ] Applied to dev and recorded — n/a: no new migration; existing files re-run on dev, see decision file
- [x] File is re-runnable: the committed files were re-run on dev
- [ ] Existing rows still read correctly — n/a: DDL objects only; no data touched
- [ ] Constraints exercised — n/a: no new constraint
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: production and UAT not touched

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | no access change | n/a |

- [ ] Every login above tested — n/a: no access change
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual — n/a: no UI surface
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console — n/a: no UI surface
- [ ] Network — n/a: no UI surface

## 6. Regression

- [ ] Pages nearest the change — n/a: no code changed; one regression made by the re-runs (older versions of later-redefined objects) was found by grep and repaired, see decision file
- [ ] Shared file touched — n/a: none touched
- [ ] Every fault leaves a test — n/a: a dev-database correction, no test could have caught it
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog item ticked: #mdryr t5 done in `docs/backlog-tasks.json`
- [x] Decision file added: `docs/decisions/2026-12-24-dev-migration-drift.md`
- [x] README still accurate
- [ ] **Release notes.** n/a: no user sees this, it is a dev database correction
- [x] Commit messages say why
- [x] Claims were measured: before and after snapshots of the live objects, and `--status` output

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is unedited — n/a: no deployed evidence
- [ ] Public pages re-checked — n/a: no public change
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: nothing deployed; dev objects only

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Re-running 0574, 0586, 0588 and 0605 on dev put back older versions of objects later migrations replaced | fixed same day, see decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is the record
- [ ] Handed to the production release manager — n/a: dev only

Result: pass
