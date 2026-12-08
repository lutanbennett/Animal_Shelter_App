# Moving a shelter's Drive onto the platform account

**2026-12-06.** Lanna's files were moved from the Director's personal Google
account to the platform account `cooperjaidee09@gmail.com`, and
`scripts/drive-move-to-platform-account.mjs` is the script that did it.

## Why this exists at all, when the files had just been moved

They had. On 2026-12-05 the same shelter's 1,015 files were moved *onto* the
Director's own account (`#rqv5c`), which was the plan of record since October:
the shelter should own its own storage and nobody should hand over a Gmail
sign-in to do it.

What that run surfaced was a number nobody had: her account is a free 15 GB
Google account with about 3 GB spare and 12 GB of her own things already in it.
The shelter's tree is 1.12 GB today and Lutan expects *"at least 20 times the
volume still to come"* — around 22 GB — so the destination could not hold what
was being moved to it, and the shelter's storage was capped by one person's
personal account.

Three answers were weighed over the following day: build the storage
abstraction (`#eqzfp`, large — 147 files import the Drive module and there is no
storage interface), put the files on the Pi (`#onsto`), or buy storage on the
platform account. Lutan bought a 400 GB Google plan on `cooperjaidee09`, and this
is the script that uses it.

**So this does not supersede `#rqv5c` and does not close `#eqzfp`.** It is the
interim answer: the shelter's files sit on storage the platform pays for, which
buys the time to build the abstraction properly rather than under pressure.

## What the script is

`drive-move-to-shelter-account.mjs` pointed the other way. Source is the
`GOOGLE_OAUTH_*` account, destination is `BACKUP_GOOGLE_OAUTH_*`. It reuses that
script's guards from `scripts/lib/drive-move-guards.mjs` **unchanged** — a
production run needs a backup under six hours old and a sentence typed at the
keyboard, and it refuses when source and destination resolve to the same account.
Those guards exist so the thing refuses when nobody is there, and they were not
weakened to make a second script easier to write.

## The one genuinely new part: `--prior`

This is the piece worth remembering, because getting it wrong is silent.

A first move rewrites the database from source ids to destination ids. After it,
**the database holds the first move's destination ids** — not the source's. The
new map produced by a second move is keyed by the *source* account's ids, because
that is the tree being walked. So a remap built from the new map alone matches
nothing: every `update … where col = <source id>` affects zero rows, the script
reports success, and the shelter's files go dark the moment the credentials flip.

`--prior` takes the earlier run's map and joins on it, so the pairs written are
`[previous destination id] → [new destination id]`, which is what the database
actually holds:

```js
const pairsFor = () => [...mapped]
  .filter(([from, to]) => ID.test(from) && ID.test(to))
  .map(([from, to]) => [prior.get(from) ?? from, to])
  .filter(([a, b]) => ID.test(a) && ID.test(b));
```

**The `?? from` fallback deserves suspicion, and was checked rather than trusted.**
It means "if this id was not in the prior map, assume the database still holds the
source id". On this run it was never used: 1,381 of 1,381 entries resolved through
`prior`, and the 1,381 pairs had 1,381 distinct database-side ids. Had it fired, it
would have rewritten rows that were *not* part of the previous move — which is
exactly what the two `platform_content` rows are (below). **Before any future
second move, check how many pairs come through the fallback. A non-zero count is
a question, not a detail.**

## Go-live is one request on purpose

The id rewrite, the shelter's `drive_root_folder_id` and the
`shelter_drive_credentials` upsert go to the database as a single statement
batch, so no concurrent read can see the credentials swapped while the ids are
still old (which would be an outage) or the reverse. It then reads the row back
and exits non-zero unless the account, the `staged` flag and the root are all
what it just wrote. The script does not report success from the absence of an
error.

## What was deliberately left behind

Two `platform_content.drive_file_id` rows still point at files in the **source**
account, and that is correct. The product site resolves its credentials through
`fromEnv()` because its host has no shelter, so it reads from the environment's
account — not from whichever account the served shelter happens to use. Repointing
those two rows at the shelter's new account is what broke the product site on
2026-12-05 (`#pdsit`).

**This makes `check-drive-leftovers.mjs` exit 1 on this shelter, and that exit 1
is now the correct answer.** Its message suggests running
`drive-remap-ids.mjs --apply`, which would re-break the product site. A tool's
suggested remedy is not advice; read what the flag would do before taking it.

## What was not deleted

Nothing. The source copy — the Director's — is left intact, and so are the
originals in the foundation account. Three copies, and the reversal of the id
rewrite is only available while the source copy exists.

Deleting her copy is therefore a separate, later step, and **its order matters**:
the app's token is `drive.file`-scoped, so it can trash only files it created,
and only while her consent stands. **Delete first, disconnect second.**
*(SUPERSEDED 2026-12-06: no longer holds as written, see the addition at the foot of this file. And 2026-12-08: do not disconnect at all, the shelter's calendar runs through the same account.)* If she
revokes the app before the files are cleared, 1,015 files are stranded in her
account and only she can remove them, by hand. Trash, never purge — Google keeps
a trashed file for 30 days, which is the difference between a mistake and an
incident.

## What this change does not fix, and should not be mistaken for

The Drive-space tile on System status now reads *1.2 GB of 400 GB*. That is the
platform account's whole ceiling, not the shelter's share, so the day a second
shelter joins that account each shelter's tile will count the other's bytes.
Filed as `#shqta` the same day, with the fault located at
`src/app/admin/status/health-tiles.tsx` and the hard part named: Drive has no
folder-size call and the app records a size for videos only, so a shelter's own
usage has to be summed and cached rather than read.

One temporary effect, recorded so it is not mistaken for damage: `readCachedPhoto`
and `readMirroredFile` are keyed by Drive file id, and every id changed, so the
Pi's mirror misses until the nightly run repopulates it. Reads go to Drive in the
meantime. It corrects itself in one night.

## Also changed: `.gitignore` matches `prior*.jsonl`

An id map is a list of real production Drive file ids and this repository is
public. Only `drive-move-map.*.jsonl` was ignored, so a map carried into the next
run under the name `--prior` is usually given sat untracked and one `git add -A`
from being published. Renaming a file should not be able to un-ignore it.

> **Addition 2026-12-06 (#dvtwo): "Delete first, disconnect second" above no longer holds as written.** Go-live overwrote the live credentials row, so no existing script can trash her copy; her credential is recoverable only from the pre-go-live backup. The usual route is that she trashes the one folder by hand. See `2026-12-06-drive-sharing-live-tree.md`.
