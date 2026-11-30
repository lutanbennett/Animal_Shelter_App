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
The proof figures (shas landed, feed read back, rows written) are in this stream's PR body.
