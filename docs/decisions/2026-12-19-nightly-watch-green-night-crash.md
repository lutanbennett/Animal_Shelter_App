# The nightly watch crashed on every green night (#shrec)

2026-12-19. `nightly-watch.yml` first fired on GitHub the same day it merged (PR #2544) and failed on its first two runs, both after a
check had passed. The decision was right ("green, open issue none -> nothing") and the script then carried on into the close
branch and ran `gh issue comment null`.

**Cause.** The script used `await exitWith(0)` as an early exit. `exitWith()` sets the exit code and returns; its own contract says it
does not stop the script. The earlier local proof ran `plan()` alone for this case, so nothing exercised what followed it.

**Fix.** What each decision does moved into `act()`, with every branch named and no early exit, and a test asserts the exact `gh`
calls for all five cases. Reproduced with the real `gh` for the crashing case: no call, exit 0.

**Still unproved on GitHub:** a red run opening its issue. `advisories.yml` fails on purpose, so its next nightly run shows that
(`shrec.t6` stays open). Issue #2541, left open by the first stream's testing, was closed.
