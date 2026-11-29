# Feature test plan

## Header

| | |
|---|---|
| Feature | UPS battery tile on Settings → System status, read by the Pi from NUT over TCP, also in the Home Assistant feed |
| Backlog item | `docs/backlog.md` → `#gvnrr` piece (4) only (item stays open; note added on the `backlog` branch after merge, see §7) |
| Branch / worktree | `claude/ups-status-tile` @ `C:\Development\Animal_Shelter_ups-status-tile` |
| Dev server | `preview_start` name `dev` → `http://localhost:3001` |
| PR | #1935 |
| Tested by / date | Claude / 2026-11-29 |
| Carries a migration? | no (`status_alert_checks.check_key` is free text, 0098, so the new `ups` key needs none) |
| Tested at SHA | `9058ee9fe` (gates; the Pi test deploy built `29fa1ed4e`, which differs only by the decision file and release note) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a `checkUps()` in the System status family that reads the UPS through NUT on the Pi and turns a failing battery into a red tile, which is `#gvnrr` piece (4)'s "feed battery state into Settings → System status"
- [x] Files/areas touched listed: `src/lib/status/ups.ts` + `ups.test.mjs` (new), `src/lib/status/health.ts`, `src/lib/status/health-feed.ts`, `src/lib/status/alerts.ts`, `src/app/admin/status/page.tsx`, both dictionaries, `src/lib/releases.ts`, `scripts/check-status-health.mjs`, `docs/decisions/2026-11-29-ups-status-tile.md`. No `worker/`, no migration
- [x] Cards affected identified: none. System status is Admin only (`requireAdminUser()`), outside the card system; the tile is read-only with no control. Signed-out public: nothing, except that `GET /api/status/health` (own bearer token) gains `checks.ups` and three numbers
- [x] Anything explicitly **out of scope** written down: the alert MAIL for a failing battery (it cannot see the UPS, decision file; follow-up filed); moving the Pi, WAN router and FR205 onto the UPS and the timed mains-off run (Lutan's); fixing NUT's misread fields (`output.voltage` 4.2, maker `1`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`:

```
=== gates: typecheck exited 0 after 21s
=== gates: lint exited 0 after 292s
=== gates: test exited 0 after 41s
=== gates: build exited 0 after 148s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration; the alert run's `status_alert_checks` gains an `ups` row in a free-text key column
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on the Pi's test service the tile reads the real UPS (§8, pasted)
- [ ] Data persists — reload the page and the change is still there — n/a: read-only tile, nothing is saved
- [ ] Create / edit / delete all exercised — n/a: read-only tile
- [x] Empty state renders sensibly: off the Pi (dev, `next dev` on 3001, signed in as Admin by headless Chrome) the tile is grey "Not in use" with "Not read here: the UPS is plugged into the Pi, so only a page drawn by the Pi can see it." and the page renders around it
- [x] Invalid input is rejected with a readable message, not a crash: NUT's `ERR DRIVER-NOT-CONNECTED` / `DATA-STALE` / `UNKNOWN-UPS`, a refused port, a silent server and a truncated list each give an amber tile with a plain reason (`ups.test.mjs`, 12 tests, including real TCP round trips against a stand-in `upsd`; the silent one times out in about 0.3 s)
- [x] Boundary cases checked: charge 20 red / 49 amber / 50 green; `RB` and `LB` red at any charge; `OB` amber; a status without `OL` amber; missing charge or status amber; `ups.load` 0 green (`ups.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/status`, UPS tile | sees the tile | seen on dev (grey) and on test (§8) |
| any login without Admin | `/admin/status` | refused by `requireAdminUser()`, unchanged by this PR | not re-tested: the gate is untouched |
| signed out | `/api/status/health` | 401 without `STATUS_READ_TOKEN`, unchanged | `scripts/check-status-health.mjs` passes |

- [x] Every login above tested (Admin driven; the other two rows rest on unchanged gates and the feed check script)
- [ ] A login that should not have access is blocked server-side — n/a: no new route or gate; `/admin/status`'s `requireAdminUser()` and the feed's token are unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual has no System status tile-by-tile topic to extend
- [x] Translatable strings go through the translation path: the tile's words are in `en.ts` and `th.ts` (Thai written for every string)
- [x] Mobile viewport (375px): no horizontal overflow on `/admin/status` (headless Chrome, `scrollWidth <= innerWidth`)
- [ ] Browser console clean — n/a: driven headless, which does not collect the console; the tile adds no client code (server component)
- [ ] Network clean — n/a: no client requests added; the NUT read is server-side on the Pi

## 6. Regression

- [x] The pages nearest the change still work: the rest of `/admin/status` rendered on dev and on test alongside the tile
- [x] Any shared file touched checked from a second page: `health.ts` / `health-feed.ts` are also read by `GET /api/status/health`, checked by `scripts/check-status-health.mjs` (all pass) and by the alert run, whose `TITLES` must list every key (typecheck enforces it)
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing to merge)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#gvnrr` stays open (pieces 1–3 and the timed run are Lutan's), and the `backlog` branch had already rewritten both `#gvnrr` and `#mzu7v` today, so a note here would conflict at the daily merge; the piece-(4) note, the `#mzu7v` partial-close note and the alert-mail follow-up go on the `backlog` branch right after this merges
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2026-11-29-ups-status-tile.md`
- [x] `README.md` still accurate (it does not list the System status tiles)
- [x] **Release notes.** An Admin will see a new tile appear on Settings → System status, so `unreleased` has `{ text: …, admin: true }`. No step stands between the release and the tile working: NUT already runs on the one Pi that serves production, so the note is true on the day the release deploys
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The NUT answer was read on the Pi over raw TCP before the parser was written; the alert-path claim was traced through `worker/index.mjs` `scheduled()` and `alerts.ts`, and the tile was read on the deployed test service

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: the tile is drawn by the Pi, so the deploy that matters is the Pi's test clone, `./scripts/pi/deploy-pi.sh --env test --ref origin/claude/ups-status-tile` (the Worker for test only forwards to the Pi and carries none of this code). The Worker was not redeployed
- [x] Smoke-tested on `test.lannacare.org` (Pi test clone at `29fa1ed4e`, `deploy-pi: lanna-care-test running`, `served by: x-lanna-served-by: pi`; then the page read as Admin by headless Chrome, output unedited):

```
served-by: pi url: https://test.lannacare.org/admin/status
TILE: UPS battery | OK | On mains power. Battery at 100% (27.4 V). | The UPS's own runtime estimate: about 60 minutes. That is the unit's guess from the load it thinks it has, not a timed run. | Checked 29 Nov 2026, 16:07 · 94 ms
```

- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary**: 20/21 red-to-amber is covered by 20 (red) and 49 (amber); 49/50 amber-to-green by 49 and 50
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager (production deploy is Lutan's)
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: `./scripts/pi/deploy-pi.sh --ref <previous sha>` on the Pi. Nothing to revert in the database; the `ups` row the alert run writes in `status_alert_checks` is harmless if left

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A failing UPS battery cannot raise the alert MAIL: the mail run is on the Worker, where the check is always grey | deferred to backlog (follow-up item; decision file names the fix). Home Assistant (`#mzu7v`) can alert on the feed meanwhile |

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

Manual verification by: n/a: read-only tile, read on the deployed test service by a driven browser; nothing needs a person's eyes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own diff and the body names it
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
