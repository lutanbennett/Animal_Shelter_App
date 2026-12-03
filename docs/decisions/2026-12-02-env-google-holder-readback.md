# A read for `shelters.uses_environment_google` (#uegrb)

`check-production.mjs env-google-holder [--env test|uat]` names the shelter holding the flag, by key and name. It lives in `scripts/lib/readonly-checks.mjs`, so it inherits the allow rule `check-production.mjs` already has (inferred from that structure, not confirmed against production by this stream).

## What it reports
- **One holder:** `Exactly one holder: <key> ("<name>")`, exit 0. An archived holder is flagged and exits 1.
- **None:** the silent-failure state. Credentials stop resolving with no error and no log. Reads as a problem, exit 1, and prints the fix.
- **More than one:** `shelters_one_env_google_idx` should make this impossible, so the check reads the rows instead of trusting it. It lists every holder, says do not deploy, and says the index is missing; exit 1. Not reachable on dev (the index refused a second holder with 23505), so that branch is proved by the database error only.

## Why a count was not enough
`check-shelter-settings.mjs` reading 1 shelter only argues the flag is on `lanna`. It does not read the flag.

## The lesson
**A migration whose whole effect is one value ships with the read that proves it, in the same PR.** If the effect is invisible when wrong (a flag, a default, a setting), write the allow-listed read first and put its command in the release procedure's after-the-apply section.

Proved on dev: flag cleared (check said none), set back to `lanna` (one holder). Dev was left as found. Not run on production.
