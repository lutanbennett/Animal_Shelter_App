# Feature test plan

## Header

| | |
|---|---|
| Feature | The daily backup tile reads the backup job's own status file |
| Backlog item | `docs/backlog.md` → `#bkloc` |
| Branch / worktree | `claude/backup-tile-truth` @ `C:\Development\Animal_Shelter_backup-tile-truth` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 3ecd1afc2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `scripts/backup.mjs`, new `scripts/lib/backup-status.mjs`, `src/lib/status/pi-jobs.ts` (+ test), `checkBackup` in `src/lib/status/health.ts` only
- [ ] Cards affected identified — n/a: no card changes; the tile sits on System status and who sees it is unchanged
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised: the Worker's alert run still looks in Drive (decision file, "The old root fallback")

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 22s
=== gates: lint exited 0 after 183s
=== gates: test exited 0 after 42s
=== gates: build exited 0 after 124s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the writer run on the Pi's own Node (v22, in `/tmp`, removed after) wrote a file that the reader judges green with 13 kept; `pi-jobs.test.mjs` pins the same against last night's real log figures
- [ ] Data persists — n/a: nothing is saved through the app
- [ ] Create / edit / delete all exercised — n/a: read-only tile
- [x] Empty state renders sensibly (no rows yet): no status file reads amber "has not reported yet", tested, never "no backups"
- [x] Invalid input is rejected with a readable message, not a crash: a garbled file is amber (existing `judgePiJob` path)
- [x] Boundary cases checked: 31 h amber, 51 h red, a failed night amber with the last success kept, a first run that failed red

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: access to System status is unchanged | | |
| signed out | n/a: unchanged | | |

- [ ] Every login above tested — n/a: no access change; only the tile's data source changed
- [ ] A login that should not have access is blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the tile's meaning and wording are unchanged
- [ ] Translatable strings go through the translation path — n/a: the new English text is a check's error detail, as the mirror's and clone's are
- [ ] Mobile viewport (375px) — n/a: no layout change
- [ ] Browser console clean — n/a: the new path runs only on a page drawn by the Pi in production; off the Pi the tile is unchanged
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked): the mirror and clone cases in `pi-jobs.test.mjs` all still pass (21 of 21)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared UI file touched; `health.ts` changed only inside `checkBackup`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — pending: the tile is proven against a fixture and the writer on the Pi's Node, but not yet on the real machine; that needs the next production Pi release and one 03:00 run, then reading the tile against `~/backups/backup.log`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2026-12-01-backup-writes-its-own-status.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the fix reaches an Admin only after the next production Pi release and one 03:00 run; the note belongs with that release, not before the step is done (release-note truth rule)
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: the log figures, the crontab line and the service's user and HOME were read on the Pi today

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: ages are computed from ISO instants, no calendar date is derived
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary**: 13 h green, 31 h amber, 51 h red
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: the only pasted output is the gates block, pasted as printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none needed; `BACKUP_STATUS` is optional and the Pi default is right

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` — n/a: no migration
- [ ] For a **destructive or rewriting** migration only — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: `deploy-pi.sh --ref <previous sha>` on the Pi; a leftover `~/backups/status.json` is then simply unread. No migration.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Off the Pi (the Worker's alert run) the backup is still judged by the Drive look, so the alert mail can still say "no backups" if production's Worker holds only the photo root | deferred to backlog (decision file names the two ways to close it) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the next production Pi release and the 03:00 run after it, the Daily backup tile shows the newest dump and "13 kept" (or whatever the log's last "Backups kept" line says) | Settings → System status on production, against `~/backups/backup.log` on the Pi |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-01

### Manual verification

Manual verification by: pending: the tile on production after the next release and one 03:00 run

Result: pass with accepted defects
