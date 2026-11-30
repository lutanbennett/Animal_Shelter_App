# `#pjmal` on test: why the alert run wrote `off`, and the proof

## The `off` rows were a deploy race, not a fault in the amber path

PR #1944 reported that the 16:15 UTC alert run on 2026-11-29 wrote `driveMirror` and `spareClone` as
`off` where its code should have written amber ("its feed had no Drive mirror state"). Cause,
established from `wrangler deployments list --env test`:

| UTC (2026-11-29) | Version | Source |
|---|---|---|
| 16:01:34 | `f57c8276` | #1944's branch (`#pjmal` code) |
| 16:01:46 | `97afd4eb` | `worker-cron-dies` branch, **12 seconds later** |

Two streams deployed the test Worker within the same minute, and the second won. `97afd4eb` was built
from a branch that did not yet have #1944, where `checkDriveMirror()` reads
`if (renderedBy() !== "pi") return piJobNotOnPi();` (`git grep` at `4799906d1`), a plain `off`. So the
16:15 run never executed #1944's code at all. The amber path in `askPiAboutJob()` was never reached
and is not at fault.

**The lesson worth keeping:** a stream reading a test-Worker result must first check that
`wrangler deployments list --env test` still shows its own version on top. Two streams deploying test
on the same afternoon overwrite each other silently, and the loser's proof reads the winner's code.

## The test Pi's build

The test clone (`~/Animal_Shelter_App_test`) was at `56b2f9f81` (#upsml, built 2026-11-29 18:00 +07),
which predates the Pi-jobs feed. Its local `main` read "ahead 1" only because the clone had not
fetched since; `56b2f9f81` is on `origin/main`, so `deploy-pi.sh`'s `reset --hard` lost nothing.

## What was proved, 2026-11-30

- **Test Pi:** `deploy-pi.sh --env test` landed `ceecef1a5` over `56b2f9f81`; asset check passed, served by `pi`.
- **Test Worker:** `deploy.mjs --env test` deployed `2cf38b50` (this branch: `main` plus this file).
- **The Worker's own run, 00:30:41 UTC:** `driveMirror` ok, `spareClone` ok, `ups` ok in `status_alert_checks`
  on dev. Before (00:15:40, old Worker): `driveMirror` off, `spareClone` off, `ups` ok.
- **Simulated red on dev** (`STATUS_ALERT_SIMULATE_FAIL=driveMirror,spareClone`, two POSTs to `/api/status/alerts`
  on `localhost:3005`): the second run sent one mail, *"Not working: Drive mirror on the Pi, Spare boot disk"*, to the
  product administrators with the platform footer. No shelter mail, correctly: locally there is no Pi feed, so no
  per-shelter halves.

## Why there are no `driveMirror:<key>` rows yet

The mirror job (`drive-mirror.service`) runs from the **production** clone, at `cbd69edee` (0.50.0), which predates
#1941's per-shelter mirror. Its `status.json` has no `shelters` block, so the feed carries no per-shelter halves and
the alert run writes none. They arrive with the next production Pi deploy; nothing in `#pjmal` is wrong.

## A side observation, not chased

A `curl` on the Pi to `127.0.0.1:3001/api/status/health` with the token in the test clone's env files answered 401,
while the Worker's token is accepted (its `ups` read `ok` before and after). So the files' token and the Worker's
secret are probably different values; the Worker's is the one the alert run uses.
