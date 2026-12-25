# record_intake() goes back to rls_definer (0638)

**2026-12-25, found by the strict tenancy lint in the `0.61.0` release, after the apply.** One function flagged on production, UAT and dev, against zero the day before: `record_intake`, owned by `postgres`.

**Cause.** `0634` ran `drop function` and then `create`. A new function belongs to whoever creates it, so the ownership given earlier was lost. `create or replace` would have kept it. `0627` drops and recreates too, and restates the owner.

**What it allowed.** Row-level security does not hold `postgres`, so the function read every shelter's enclosures. An intake naming another shelter's enclosure was accepted; one naming none took any shelter's *Unassigned*. Proved by the harness for `0638`, which failed before the fix.

**What it did.** Nothing found: no animal was added on production or UAT between the apply (about 22:17 Thai time) and this reading, and production has one *Unassigned* enclosure.

**Why the pull request passed.** `check-tenancy-migrations.mjs` leaves a function that an earlier file already created to the nightly run, because a replace keeps its owner. A drop and create is not a replace, and the check does not tell them apart. The nightly run on dev did go red, at 19:39 the same day. Teaching the check the difference is **not done here**: it is a change to a guard and gets its own review.
