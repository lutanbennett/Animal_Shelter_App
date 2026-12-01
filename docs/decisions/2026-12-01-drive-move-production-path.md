# The Drive move gets a production path, with guards (#rqv5c)

**Decided 2026-12-01 by the `drive-move-production` stream, as its brief asked.** Builds on
`2026-11-22-shelter-drive-move.md`. Running it is still not the stream's: the Director's Connect press, then Lutan's run.
The steps for that run are in `docs/drive-move-production-run.md`.

## What the old refusal guarded

`scripts/drive-move-to-shelter-account.mjs` had, as the first line of `main()`:

```js
if (envName === "production") throw new Error("Refusing --env production: this script only ever writes to dev or UAT.");
...
if (appEnv !== "dev" && appEnv !== "uat") throw new Error(`Refusing: ${projectRef(env)} is "${appEnv}" ... Only dev and uat are allowed.`);
```

and its header said *"Production is the Director's consent plus Lutan's run, with a backup, as a deliberate decision."*
That one blanket refusal stood in for five separate fears:

1. **Running it by accident**: a wrong `--env`, a command recalled from shell history, an agent running it unasked.
2. **No way back if the go-live goes wrong**: `--go-live` rewrites every stored Drive id in one statement.
3. **Copying with nowhere to copy to**: production has no `shelter_drive_credentials` row, so the shelter still runs
   on the foundation's environment-variable Drive.
4. **Copying to the wrong place**: into the foundation's own Drive, or into an account that isn't the shelter's.
5. **Going live with files still missing.**

## Each guard, and why it has this shape

- **The dry run stays the default.** No flag means it writes nothing anywhere. On production that is free: it needs no
  backup and no typing, so it can be run as often as wanted to read the counts.
- **`--env` must match the database it reaches** (`checkEnvironment`). The old check allowed only dev and UAT; now each
  `--env` name must resolve, by `src/lib/app-env.ts`, to its own environment. A production env file sitting under the
  wrong name is refused before anything is read. (Fear 1.)
- **A fresh backup, checked, not just claimed** (`checkBackupFile`, fear 2). `--apply` and `--go-live` on production need
  `--backup <file>`, and the script checks the file itself:
  - its name is `lannacare-production-<time>.dump.age`, which is the name `backup.mjs --env production --local` writes;
  - it is not empty;
  - it starts with the `age-encryption.org/v1` header;
  - **both** the time in its name and the file's own time are within **6 hours**.

  *Why a local file and not the Pi's nightly backup:* the nightly backup's record (`~/backups/status.json`) lives on the
  Pi, and this script runs on the PC, so checking it would mean an SSH hop from inside a destructive script. Making one
  more backup on the PC just before the run is a single command, and it gives a dump taken *after* the last change that
  matters, not up to a day before. *Why 6 hours:* the copy itself takes hours at production volume, and staff write
  records all day. A day-old dump would lose a day of work if it ever had to be restored. *Why the file time too:* a
  renamed old dump would otherwise pass on its name alone. What it cannot prove: that the dump restores. The restore
  rehearsal (`scripts/restore-rehearsal.mjs`) is what proves that, and it is not run here.
- **A typed confirmation, not a flag** (`confirmationPhrase` / `checkConfirmation`, fear 1). After the dry-run counts
  are printed, each production step asks the person to type, for example, `COPY lanna TO <the new account's address>`
  (or `GO LIVE …`). A flag can be pasted, scripted or left in shell history. The phrase has to be read off the screen,
  and it names the direction of the move. **If nobody is at a keyboard (stdin is not a terminal), the script refuses
  before it reads anything**, so neither an agent nor a pipe can answer for a person.
- **The missing destination is refused in words** (`checkDestination`, fear 3). With no connection row, the message
  says the Director must open Settings and press Connect beside Google Drive with the shelter's own account, that
  nothing was copied, and that nothing will ever be copied into the foundation's Drive instead. The script has no code
  path that builds the new account from the environment's variables: the new token comes **only** from the shelter's
  row. A missing `DRIVE_CREDENTIALS_KEY` (`#83137`) gets its own sentence too. Before, it failed as a generic
  "not set".
- **The same account twice is refused** (`checkAccounts`, fear 4). If the "new" connection is the same Google account
  as the old one, the move would land in the foundation's Drive under another name, so the script stops. The wrong
  account at consent is already refused by the connect flow itself (`#rcwrg`, commit `67785dfe3`). This stream checked
  that the commit is on `main` and did not rebuild it.
- **The `--go-live` refusal is kept unchanged** (fear 5). Go-live refuses while a fresh walk of the old tree finds
  anything unmapped, and it still writes the remap, the new root and the un-staging in one statement.
- **What is unchanged:** the script never writes to the source account, the remap logic, the resumable map
  (`drive-move-map.production.lanna.jsonl`, its own file per environment), and dev/UAT behaviour apart from the
  environment-match check.

## What was proved, and what was not

- **Proved by unit tests** (`scripts/drive-move-guards.test.mjs`, 6 tests): every refusal above, including a renamed
  old backup, an unencrypted dump, a future-dated name, the same account in a different case, and a mistyped phrase.
- **Proved for real on dev** (`--env test`, dry run): shelter `lanna`, which has no connection row on dev today, the
  same shape as production, printed the missing-destination sentence and stopped. `test-shelter-2`, which has a live
  connection, printed the already-live refusal.
- **Not run: any `--env production` command, even one that stops before reading anything.** The session's safety
  classifier refused it, which is the right call for a stream. So the production wiring (the backup check running
  before any read, and the keyboard check) is proved by reading the code and by the unit tests, not by a production
  run. Lutan's first command, the dry run, is the first real production exercise.
- **Not provable here: the copy and go-live at production volume.** Dev proved the copy (2026-11-22) and UAT proved
  it through `--go-live` (2026-11-23, 912/912 files). Production's tree has still never been measured, and the dry run
  reports it.

## Two small changes beside the script

- **`scripts/check-drive-leftovers.mjs` now runs on production.** It only ever runs two `select`s, and it's the last
  step of the run (it shows whether any stored id still points outside the copy). Its blanket refusal is replaced by
  the same environment-match check.
- **`drive-move-map.*.jsonl` is gitignored.** The production map sits in the main checkout after the run, and the
  repo is public.
