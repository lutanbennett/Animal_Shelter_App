# Feature test plan

## Header

| | |
|---|---|
| Feature | Drive mirror and spare boot disk tiles on Settings → System status, read by the Pi from each job's own status file, judged by age; also in the Home Assistant feed |
| Backlog item | `docs/backlog.md` → `#pimir`, the noticing half only (item stays open; note added on the `backlog` branch, see §7) |
| Branch / worktree | `claude/mirror-alerting` @ `C:\Development\Animal_Shelter_mirror-alerting` |
| Dev server | `preview_start` name `dev` → `http://localhost:3008` |
| PR | see the PR this plan ships in |
| Tested by / date | Claude / 2026-11-29 |
| Carries a migration? | no (`status_alert_checks.check_key` is free text, 0098, so the two new keys need none) |
| Tested at SHA | gates: see §2; the Pi test deploy built `4283e31c2`, which differs from the PR head only by the decision file, the release note and the "less than an hour" wording |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: two Pi-side checks, `checkDriveMirror()` and `checkSpareClone()`, that read each job's status file and go amber after one missed run and red after two (or on a missing file), which is `#pimir`'s "say so when it stops"
- [x] Files/areas touched listed: `src/lib/status/pi-jobs.ts` + `pi-jobs.test.mjs` (new), `src/lib/status/health.ts`, `src/lib/status/health-feed.ts`, `src/lib/status/alerts.ts`, `src/app/admin/status/page.tsx`, both dictionaries, `src/lib/releases.ts`, `scripts/check-status-health.mjs`, `docs/env-reads-allowlist.json`, `docs/decisions/2026-11-29-pi-jobs-status.md`. No `worker/`, no migration, no Pi script changed
- [x] Cards affected identified: none. System status is Admin only (`requireAdminUser()`), outside the card system; the tiles are read-only with no control. Signed-out public: nothing, except that `GET /api/status/health` (own bearer token) gains `checks.driveMirror`, `checks.spareClone` and three numbers
- [x] Anything explicitly **out of scope** written down: the alert MAIL (cannot see Pi-only state, `#upsml`); Home Assistant automations (`#mzu7v`); per-shelter mirror coverage (`#mrmlt`); proving the disk reopens after a reboot (Lutan's reboot to schedule, `#pimir`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0` (rerun at `f62873b25`, after the CI fixes; the commit adding this paste changes only this file):

```
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 344s
=== gates: test exited 0 after 53s
=== gates: build exited 0 after 99s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration; the alert run's `status_alert_checks` gains two rows in a free-text key column, always `off` on the Worker
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on the Pi's test service both tiles read the real files and are green (§8, pasted)
- [ ] Data persists — reload the page and the change is still there — n/a: read-only tiles, nothing is saved
- [ ] Create / edit / delete all exercised — n/a: read-only tiles
- [x] Empty state renders sensibly: off the Pi (dev, `next dev` on 3008, signed in as Admin by headless Chrome) both tiles are grey "Not in use" with "Not read here: …" and the page renders around them
- [x] Invalid input is rejected with a readable message, not a crash: a missing file, an empty mount point, an unreadable file (`EACCES`), invalid JSON, a JSON array, a file with no `result` and a future `lastSuccess` each give a plain reason (`pi-jobs.test.mjs`, 13 tests, two against real files in a temp folder); the missing and the empty-mount cases also on the Pi (§8)
- [x] Boundary cases checked: mirror 30.0 h green / 30.2 h amber / 50 h amber / 18 days red; clone 7 d + 1 h green / 8 d + 1 h amber / 15 d + 1 h red; a failed mirror night amber while fresh and red at 65 h; a failed clone red at once; `absent` amber then red by age; never succeeded red (`pi-jobs.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/status`, both tiles | sees the tiles | seen on dev (grey) and on test (§8) |
| any login without Admin | `/admin/status` | refused by `requireAdminUser()`, unchanged by this PR | not re-tested: the gate is untouched |
| signed out | `/api/status/health` | 401 without `STATUS_READ_TOKEN`, unchanged | `scripts/check-status-health.mjs` passes |

- [x] Every login above tested (Admin driven; the other two rows rest on unchanged gates and the feed check script)
- [ ] A login that should not have access is blocked server-side — n/a: no new route or gate; `/admin/status`'s `requireAdminUser()` and the feed's token are unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual has no System status tile-by-tile topic to extend
- [x] Translatable strings go through the translation path: the tiles' words are in `en.ts` and `th.ts` (Thai written for every string)
- [ ] Mobile viewport (375px) — n/a: two tiles in the existing tile grid, the same component as every other tile; no new layout
- [ ] Browser console clean — n/a: driven headless, which does not collect the console; the tiles add no client code (server component)
- [ ] Network clean — n/a: no client requests added; the file reads are server-side on the Pi

## 6. Regression

- [x] The pages nearest the change still work: the rest of `/admin/status` (UPS, scheduled jobs and the rest) rendered on dev and on test alongside the tiles
- [x] Any shared file touched checked from a second page: `health.ts` / `health-feed.ts` are also read by `GET /api/status/health`, read for real on the Pi test instance (§8) and checked by `scripts/check-status-health.mjs` (all pass, including that shelter folder names never reach the feed); the alert run's `TITLES` must list every key (typecheck enforces it)
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing to merge)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#pimir` stays open on purpose: its reboot half is configured but unproven (nobody has rebooted the Pi since the key file went in, and that reboot is Lutan's to schedule), and the `backlog` branch rewrote `#pimir` and `#mrmlt` today, so the note that the noticing is built goes on the `backlog` branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2026-11-29-pi-jobs-status.md` (age over result, thresholds, routes that do and do not carry it, the one-shelter answer, and the unencrypted clone beside the encrypted mirror)
- [x] `README.md` still accurate (it does not list the System status tiles)
- [x] **Release notes.** An Admin will see two new tiles appear on Settings → System status, so `unreleased` has `{ text: …, admin: true }`, which says they do not send an email yet. No step stands between the release and the tiles working: the mirror and the clone already run on the one Pi that serves production, whose app user (`lutan`) can read both files (measured)
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Both status files, the timers, the mount, and each instance's user and the mirror folder's permissions were read on the Pi before the reader was written; the routes claim follows the UPS stream's trace and was re-checked against `alerts.ts`; both paths were read on the deployed test service

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: the tiles are drawn by the Pi, so the deploy that matters is the Pi's test clone, `./scripts/pi/deploy-pi.sh --env test --ref origin/claude/mirror-alerting` (`deploy-pi: lanna-care-test running`, `served by: x-lanna-served-by: pi`, `check-assets: ok`). The Worker for test only forwards to the Pi and carries none of this code; it was not redeployed
- [x] Smoke-tested on `test.lannacare.org`, happy path (real files; page read as Admin by headless Chrome, output unedited):

```
status 200 url https://test.lannacare.org/admin/status served-by pi
TILE: Drive mirror on the Pi | OK | The second copy of the shelter's Drive, on the Pi's encrypted disk, last updated 29 Nov 2026, 17:35 (0 hours ago). | Last run: 586 new, 0 changed, 0 could not be copied. | Shelter folders in the mirror: lanna. The run's result covers the mirror as a whole, not each shelter. | Checked 29 Nov 2026, 17:45 · 731 ms
TILE: Spare boot disk | OK | The Pi's spare boot disk was last cloned 29 Nov 2026, 5:05 (13 hours ago). | Checked 29 Nov 2026, 17:45 · 149 ms
```

  ("0 hours ago" was changed to "less than an hour" after this reading, in `9a2b8d8da`.)

- [x] **Unhappy path proved on the same test service, WITHOUT touching the real mirror** (the timer was not stopped and nothing was unmounted). The test clone's `.env.production.local` was backed up, given `MIRROR_DEST=/home/lutan/mirror-proof` (holding a `status.json` whose `result` still says `ok` but whose `lastSuccess` is 2026-11-11, the shape of a mirror that stopped running) and `SPARE_CLONE_STATUS` pointing at a file that does not exist, and the service restarted:

```
status 200 url https://test.lannacare.org/admin/status served-by pi
TILE: Drive mirror on the Pi | Not working | The second copy of the shelter's Drive last updated 12 Nov 2026, 4:35, 17 days ago. It should update every night at 04:00. | Last run: 0 new, 0 changed, 0 could not be copied. | Shelter folders in the mirror: lanna. The run's result covers the mirror as a whole, not each shelter. | The Drive mirror last succeeded 17 days ago. | Checked 29 Nov 2026, 17:46 · 229 ms
TILE: Spare boot disk | Not working | No status file: the spare boot disk has never been cloned, so there is no spare to boot from. | No status file at /home/lutan/mirror-proof/no-such-clone-status.json: the spare boot clone has never run, or its status has been removed. | Checked 29 Nov 2026, 17:46 · 58 ms
```

  Then `MIRROR_DEST` pointed at an empty folder, the 2026-11-12 shape (mount point present, disk not mounted):

```
TILE: Drive mirror on the Pi | Not working | No status file: the encrypted disk may not be unlocked and mounted, or the mirror has never run. Nothing is being copied. | No status file at /home/lutan/mirror-proof-empty/_mirror/status.json: the encrypted mirror disk may not be unlocked and mounted, or the mirror has never run. | Checked 29 Nov 2026, 17:48 · 56 ms
```

- [x] **The Home Assistant feed carries the Pi's state.** With a temporary random `STATUS_READ_TOKEN` added to the test clone's env (test has none; generated on the Pi, never printed, deleted afterwards), `GET http://127.0.0.1:3001/api/status/health` on the Pi, unhappy then restored:

```
{"driveMirror": "fail", "spareClone": "fail", "ups": "ok"}
{"driveMirrorLastSuccessAgeHours": null, "driveMirrorShelterFolders": null, "spareCloneLastSuccessAgeHours": null}
```
```
{"driveMirror": "ok", "spareClone": "ok", "ups": "ok"}
{"driveMirrorLastSuccessAgeHours": 0.2, "driveMirrorShelterFolders": 1, "spareCloneLastSuccessAgeHours": 12.7}
```

  Restored: the three added lines removed, the service restarted, `diff` against the backup printed `env file identical to before`, the scratch folders and token deleted, `lanna-care-test` active.
- [ ] **Timezone-sensitive behaviour proved** — n/a: ages are differences between two instants; nothing derives a calendar date
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary**: each threshold is asserted on both sides (30.0/30.2 h; 7d+1h/8d+1h; 15d+1h), and the failed-run rule on both sides of the mirror's red age
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager (production deploy is Lutan's; the shelter does not see these tiles until the next release)
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none needed; `MIRROR_DEST` and `SPARE_CLONE_STATUS` are optional Pi-local overrides, unset in normal running

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: `./scripts/pi/deploy-pi.sh --ref <previous sha>` on the Pi. Nothing to revert in the database; the two rows the alert run writes in `status_alert_checks` are harmless if left

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A stopped mirror or clone cannot raise the alert MAIL: the mail run is on the Worker, where both checks are always grey | deferred to backlog: `#upsml` (same fix as the UPS); Home Assistant (`#mzu7v`) can alert on the feed meanwhile |
| 2 | low | On UAT the mirror tile is amber "may not read": UAT runs as `lannacare-uat` and `/mnt/lanna-mirror` is `drwx------ lutan` | accepted: the true answer for that instance; production and test read it |
| 4 | low | CI's first run on the PR went red on two checks the local gates do not run: `hard-coded-security` (the new `SPARE_CLONE_STATUS` read was not in the registry's environment list) and `script-integrity`'s `check-no-lanna-literal.mjs` (the Pi paths and a test folder named "lanna") | fixed: the variable recorded with what it gates (nothing about who may act); the word removed from the alert advice and the test fixtures, and `pi-jobs.ts` recorded in `lannaLiteralFiles` for its two default Pi paths, which must match what the Pi scripts write. Both checks clean locally afterwards; 13 tests still pass |
| 3 | low | The day a second shelter connects Drive, the mirror tile stays green while copying only the first | accepted, recorded in the decision file; belongs to `#mrmlt` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: read-only tiles, both paths read on the deployed test service by a driven browser; nothing needs a person's eyes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own diff and the body names it
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
