# 2026-11-29 — The Drive mirror walks every connected shelter, and the Pi decrypts (#mrmlt)

## What changed

`scripts/pi/drive-mirror.mjs` used to know two Google accounts, both written into the script (the
environment's `GOOGLE_OAUTH_*` and the platform's `BACKUP_GOOGLE_OAUTH_*`). A second shelter that connected
its own Drive would have had no copy while the nightly run went on reporting success. Its `--shelter` flag named
only the output folder, never the account, so it looked like the answer and was not. **It is removed**, and the
script refuses it with a sentence saying why.

Each run now reads `shelters` and `shelter_drive_credentials` (read-only, through the service-role key
already in the env file) and plans one walk per shelter in `scripts/pi/drive-mirror-shelters.mjs`, which is pure
and unit-tested. It uses the same rule as the app (`src/lib/google/shelter-drive-decide.ts`):

- a live (not `staged`) row is decrypted with `DRIVE_CREDENTIALS_KEY` and walked into `<dest>/<shelters.key>`;
- the fallback shelter (`lanna`) with no live row keeps the environment's account and root;
- **a shelter that has a connection but could not be copied** (dead token, an unreadable secret, no Drive folder,
  a key that is not a safe folder name) **is named** in the output and in `status.json`, and fails the run;
- a shelter that never connected a Drive is listed as `not-connected` and does **not** fail the run. There is
  nothing of its to copy, and a trial shelter must not turn the tile amber every night.

So a shelter added tomorrow is picked up with no file changed on the Pi.

## Where the decryption key lives: on the Pi. Lutan chose it, 2026-11-29

**The question, priced both ways, before he answered:**

- **(a) The Pi decrypts, holding `DRIVE_CREDENTIALS_KEY`.** This is the smallest change: one script and one
  nightly run. The cost is that the mirror job, not only the app, handles every shelter's long-lived refresh token.
- **(b) The app hands the mirror a short-lived access token per shelter**, so the mirror never holds anything
  long-lived for an account it does not own. This is safer in principle, but it is a new endpoint the Pi calls,
  guarded by its own key, plus a second place where the token rules live.

**Why (a), and the reasoning is the point:** the Pi is not only the mirror's host. It runs the app. The registry
(`scripts/lib/runtime-config.mjs`) lists `DRIVE_CREDENTIALS_KEY` as `where: "both"`, and production's deploy file
on the dev machine sets it (counted 2026-11-29, value not read). So under (b) the key would still be on the same
machine, in the app's own runtime file. (b) would protect only against the mirror process itself being
compromised, on a box where the key is already in a file beside it. That is not worth a new authenticated
endpoint. Lutan answered *"(a) Unlock on the Pi"*.

**What is NOT established, said rather than guessed:** whether the Pi's own `~/Animal_Shelter_App/.env.deploy.production`
(a hand-copied file, `docs/pi-hosting.md`) carries the key. The read over Meshnet was refused by the session's
permission classifier. It does not matter today, because production's only connected shelter is the fallback one and
uses the environment's account. It will matter the first time production has a second connected shelter, and then it
fails **loudly**, by name. `node scripts/pi/drive-mirror.mjs --plan` on the Pi answers it.

## The status.json contract

The existing top-level fields keep their meaning for `src/lib/status/pi-jobs.ts`, which was not changed in shape.
**`lastSuccess` is now the last run that copied EVERY connected shelter**, so one dead shelter ages the tile to
amber and then red rather than hiding behind the others' success. `detail` names each shelter not copied, and
`judgePiJob` already quotes `detail`. A new `shelters` map gives each one's `result`, `lastAttempt`,
`lastSuccess`, `detail` and `counts`. Nothing reads it yet, and it is the place a per-shelter tile would read.

`state.json` entries now carry a `base` (the folder), so a file is judged *gone* only when the walk of its own
shelter completed. An entry from before this change has no `base`. It is judged only on a run where every walk
completed, and it gains its `base` the first time it is seen.

## `--plan`

`--plan` copies nothing and writes no state or status. For each shelter it prints what a run would do and whether
that account's Google token can be obtained. It is the safe proof on the production Pi.
