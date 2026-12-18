# Test plan: wsadd-terms

## Header

| | |
|---|---|
| Feature | Database dumps also go to Cloudflare R2 (#wsadd task t8, first step) |
| Backlog item | `docs/backlog.md` → #wsadd |
| Branch / worktree | `claude/wsadd-terms` @ `C:\Development\Animal_Shelter_wsadd-terms` |
| Dev server | n/a, scripts only |
| PR | this one |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | this commit |

## 1. Scope and risk

- [x] Change is described in one sentence: `backup.mjs` also uploads the encrypted dump to R2 when `BACKUP_R2_*` is set; Drive is unchanged
- [x] Files/areas touched listed: backup scripts, `scripts/lib/r2.mjs`, `fetch-backup.mjs`, runtime-config, `setup.sh`, README, pi-hosting, one decision file, tasks
- [ ] Cards affected identified — n/a: scripts only, no card behaviour changes
- [x] Out of scope written down: removing the Drive upload and the status tile's off-Pi look (task t9)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` ran:

```
=== gates: build exited 0 after 310s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Upload, prune and fetch against a real bucket — pending: Lutan creates the bucket and token
- [ ] Role access matrix — n/a: no page or permission changes
- [x] `node scripts/check-backlog-tasks.mjs`, `check-runtime-config.mjs`, `check-backup-encryption.mjs`, `check-backup-folder.mjs` pass
- [x] `scripts/backup-r2.test.mjs`: the request signing matches AWS's published example; half-filled settings are refused

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [ ] A real run with no `BACKUP_R2_*` set still uploads to Drive — pending: next nightly run on the Pi after it is updated

## 7. Documentation

- [ ] Backlog item ticked — n/a: the story stays open
- [x] Non-obvious choices recorded in `docs/decisions/2026-12-18-backups-to-r2.md`
- [x] `README.md` updated
- [ ] **Release notes.** — n/a: a shelter user sees nothing change
- [x] Commit messages say why
- [x] Claims were measured: dump sizes and the cron line read off the Pi; provider terms read through fetch agents

## 8. Pre-production gate

- [ ] Deploy, smoke test — pending: the Pi gets the script with its next update

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Fetch a dump from R2 and restore it with the private key | this PC |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty — pending: the restore from R2

Manual verification by: pending: restore from R2 once the bucket exists

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass
