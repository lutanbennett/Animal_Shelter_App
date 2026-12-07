# Test plan: backup path guard

## Header

| | |
|---|---|
| Feature | Dumps, exports and decrypted backups are refused inside the repo |
| Backlog item | `docs/backlog.md` → `#bkrep` |
| Branch / worktree | `claude/backup-path-guard` @ `C:\Development\Animal_Shelter_backup-path-guard` |
| Dev server | not used |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 1fef725b1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `backup.mjs --local` now refuses a path inside the repo, and `Backups/` is ignored
- [x] Files/areas touched listed: `scripts/lib/outside-repo.mjs` (new), `backup.mjs`, `decrypt-backup.mjs`, `shelter-export.mjs`, `check-backup-encryption.mjs`, `backup-path-guard.test.mjs`, `.gitignore`
- [ ] Cards affected identified — n/a: operator scripts; no card governs them
- [x] Out of scope: `#bktok`, receipt paths on the correction scripts (see the decision file), every dump in `C:\Backups`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zeros

```
=== gates: typecheck exited 0 after 124s
=== gates: lint exited 0 after 266s
=== gates: test exited 0 after 140s
=== gates: build exited 0 after 404s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: a path outside the repo passes the guard (run 3 below)
- [ ] Data persists — n/a: no data written
- [ ] Create / edit / delete — n/a: no records involved
- [ ] Empty state — n/a: no UI surface; a script guard
- [x] Invalid input is rejected with a readable message (runs 1 and 1b)
- [x] Boundary cases checked in `backup-path-guard.test.mjs`: the repo root, a folder named `..dumps`, a sibling sharing the repo's name as a prefix, the parent folder

Actual output, no dump made and no database touched (`.env.deploy.production` is not even in this worktree, so the refusal is before the environment is read):

```
== 1   node scripts/backup.mjs --env production --local .
--local must be outside the repo (C:\Development\Animal_Shelter_backup-path-guard); "." means C:\Development\Animal_Shelter_backup-path-guard.
exit 1
== 1b  --local 'C:\Development\Animal_Shelter_App\Backups'
--local must be outside the repo (C:\Development\Animal_Shelter_App); "C:\Development\Animal_Shelter_App\Backups" means C:\Development\Animal_Shelter_App\Backups.
exit 1
== 2   git check-ignore -v Backups/x
.gitignore:2:Backups/	Backups/x
exit 0
== 3   BACKUP_AGE_RECIPIENT= node scripts/backup.mjs --local 'C:\Backups'
Backups are always encrypted, and no age recipient given
Set BACKUP_AGE_RECIPIENT in .env.deploy.test (or pass --age-recipient) to the administrator's age PUBLIC key. README "Backups" says how it is made.
exit 1
```

Run 3 is the pass-through: it got past the guard and stopped at the next check, with the recipient blanked on purpose so nothing was dumped.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | scripts run on the operator's PC | no app login involved | not applicable |

- [ ] Every login above tested — n/a: no app surface
- [ ] Server-side block — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface; a script guard
- [ ] Manual — n/a: operator tooling, not in the manual
- [ ] Translatable strings — n/a: script messages only
- [ ] Mobile viewport — n/a: no UI surface; a script guard
- [ ] Browser console — n/a: no UI surface; a script guard
- [ ] Network — n/a: no pages involved

## 6. Regression

- [x] Nearest things still work: `check-backup-encryption.mjs` passes; `check-shelter-export.mjs` reports one registry failure that this branch does not touch (defect 1)
- [x] Shared file touched: the new lib is exercised from `backup.mjs` and `decrypt-backup.mjs` by the test
- [x] Nothing merged from `main` during `sync` was broken (it brought a backlog line only)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-07-backup-path-guard.md`
- [x] `README.md` still accurate (it already says to export outside the repo)
- [ ] **Release notes.** — n/a: operator tooling; no shelter user would notice
- [x] Commit messages say why
- [x] Claims were measured by running them, except the Linux `:` case, which is reasoned from the old expression

## 8. Pre-production gate

- [ ] Tested build, deploy, smoke test, caches, secrets, migration order — n/a: scripts only; nothing in the deployed app changes
- [ ] Rollback — n/a: revert the commit; no schema or app change
- [ ] Pi's daily backup uses `--local-copy` outside its checkout — deferred: release manager, read the next run's status after the Pi next updates

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-shelter-export.mjs`: registry `exportTreatment` names `shelter_export_requests`, not a recorded unscoped table; pre-existing | deferred to backlog (for the planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at; the three runs are scripted

- [x] Open defects are accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
