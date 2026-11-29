# Feature test plan

## Header

| | |
|---|---|
| Feature | The alert mail can see the UPS: on the Worker, `checkUps()` asks the Pi's own health feed |
| Backlog item | `docs/backlog.md` → `#upsml` |
| Branch / worktree | `claude/ups-alert-mail` @ `C:\Development\Animal_Shelter_ups-alert-mail` |
| Dev server | `preview_start` name `dev-sim-ups` (dev with `STATUS_ALERT_SIMULATE_FAIL=ups`) → `http://localhost:3003` |
| PR | pending: opened after gates |
| Tested by / date | Claude / 2026-11-29 |
| Carries a migration? | no (`status_alert_checks.check_key` is free text) |
| Tested at SHA | `56b2f9f81` (deployed to test Worker and test Pi) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: on the Worker, `checkUps()` reads the Pi's `GET /api/status/health` with the origin key and `STATUS_READ_TOKEN` and takes `checks.ups.state`, the item's proposed shape
- [x] Files/areas touched listed: `src/lib/status/ups.ts` (+ `ups.test.mjs`), `src/lib/status/health.ts`, a comment in `src/lib/status/alerts.ts`, `src/lib/releases.ts`, `docs/decisions/2026-11-29-ups-alert-mail.md`, `docs/backlog.md`. No `worker/`, no migration, no new route
- [x] Cards affected identified: none. No control, no page, no route added; the feed's token guard is unchanged
- [x] Anything explicitly **out of scope** written down: setting `STATUS_READ_TOKEN` on production (Lutan's, decision file); the tile (#1935); the production deploy

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (backlog files only)
- [x] `node scripts/gates.mjs`: `gates: typecheck=0 lint=0 test=0 build=0` (code unchanged since; later commits are docs only)
- [ ] CI green on the PR — pending: CI on the PR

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

- [x] The mail half, on the dev database with `STATUS_ALERT_SIMULATE_FAIL=ups` (dev server on 3003, two `POST /api/status/alerts`): run 1 `"failing":["ups"],"failed":[]`, run 2 `"failed":["ups"]` and the mail, logged not sent (no mail binding off the Worker), unedited:

```
Subject: [localhost:3003] Not working: UPS battery

Not working (red on 2 checks in a row):
  - UPS battery: Simulated failure (STATUS_ALERT_SIMULATE_FAIL).
    The battery that keeps the Pi up in a power cut is failing or nearly empty. If the mains is on, the battery may need replacing (a lead-acid battery lasts about three years); if the mains is off, expect the Pi to shut itself down soon.
```

- [x] The fetch half: the test Worker's own scheduled run read the Pi's real state (§8): `ups` `ok` at 11:45 UTC
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is saved by a person; the run's row is read back in §8
- [ ] Create / edit / delete all exercised — n/a: no data entry
- [x] Empty state renders sensibly: no `ORIGIN_HOST` or no token on the Worker gives grey `notOnPi()`, exactly as before (code path; production today)
- [x] Invalid input is rejected with a readable message, not a crash: a 401 from the feed, a thrown fetch and a feed with an unknown state each give amber with a plain reason, never red and never green (`ups.test.mjs`, 3 new tests, 15/15 pass)
- [x] Boundary cases checked: the feed's `fail` maps to red with a reason built from its numbers (on battery, charge, the unit's estimate); `ok` and `off` pass through (`ups.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out, no token | Pi `/api/status/health` | 401, unchanged | `scripts/check-status-health.mjs` passes |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no new route or gate; the feed's token check is unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the alert mail check by check
- [ ] Translatable strings go through the translation path — n/a: the new text is the alert mail's reason line, which like every other check's error is English-only server text
- [ ] Mobile viewport (375px) — n/a: no UI change
- [ ] Browser console clean — n/a: no client code
- [ ] Network clean — n/a: no client requests

## 6. Regression

- [x] The pages nearest the change still work: on the Pi, `checkUps()` still reads NUT directly (the test Pi's feed answered `ups: ok`, charge 100, after the deploy)
- [x] Any shared file touched checked from a second page: `health.ts` also serves the feed, `scripts/check-status-health.mjs` all pass
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after it)

## 7. Documentation

- [x] Backlog item `#upsml` ticked on this branch: both DONE WHEN halves proved; production waits only on `STATUS_READ_TOKEN`, noted on the item
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2026-11-29-ups-alert-mail.md` (the shape, the two costs weighed, production's token)
- [x] `README.md` still accurate (it does not list alert checks)
- [ ] **Release notes** — n/a: STATUS_READ_TOKEN is not set on production (measured 2026-11-29, Worker and Pi), so until Lutan sets it the mail behaves exactly as before; the note belongs in the change that closes that step
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned**: production's token read by `wrangler secret list --env production` and a line count on the Pi's env file; the feed's UPS answer read on the test Pi

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test, Worker and Pi on the same commit `56b2f9f81`: Pi `deploy-pi.sh --env test --ref 56b2f9f81` (`lanna-care-test running`, `served by: pi`); Worker `deploy.mjs --env test --secrets` (version `96206a93`, 11:24:41 UTC, `STATUS_READ_TOKEN` pushed from a new test-only value)
- [x] Smoke-tested on test. The first tick on the new code (11:30 UTC) DID ask the Pi and wrote, unedited: `{"check_key":"ups","state":"warn","error":"Could not ask the Pi about the UPS: the Pi's health feed answered 403."}`. The 403 is Cloudflare's rule on `test-pi.lannacare.org` (blocks a missing or wrong `x-origin-key`): from this PC the same request is 403 without the key and 200 with it, and the test Pi's app answers 200 locally with or without the public-host header. The test Worker has no `ORIGIN_KEY` secret (`wrangler secret list --env test`) and nothing in the test layer supplies one, though `docs/pi-hosting.md` says test carries production's value. Lutan approved copying production's key to test in chat; it was set with `wrangler secret put ORIGIN_KEY --env test` at 11:41 and recorded in the main checkout's `.env.deploy.test`. The next tick, unedited: `{"check_key":"ups","state":"ok","error":null,"updated_at":"2026-11-29T11:45:41.518+00:00"}` (the Pi's own feed said `ok`, charge 100, on mains). Observed states: real `ok` on the Pi; real `warn` (refused feed) from the Worker; `fail` only simulated. A failing battery was not staged
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **For a boundary or banding change** — n/a: no band changed; the Pi's own bands are #1935's
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager (production deploy is Lutan's)
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: Lutan: `STATUS_READ_TOKEN` must be set on the production Worker AND in the Pi production clone's `.env.deploy.production` (same value); until then production is unchanged (grey)

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: redeploy the previous Worker version; the Pi side is unchanged in behaviour. Removing the token from the Worker also returns it to grey

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Test Worker had no `ORIGIN_KEY`, so its direct reads of the Pi were refused | fixed on test with Lutan's approval |
| 2 | low | `checkOrigin()` reads a 403 from the tunnel as healthy | accepted, found not fixed (decision file) |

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

Manual verification by: n/a: no screen changed; the proof is a database row written by the deployed Worker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own diff and the body names it
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
