# The Drive move scripts no longer copy database dumps

**2026-12-08, `#mvdmp`** (copying stopped; the copies are not yet counted). Follows `#bkwho`
(`2026-12-08-backup-folder-invention.md`). Same line as `2026-12-07-backup-path-guard.md`, third axis: that guarded
where a dump is written locally, `#bkwho` where one is written in Drive, this where one is copied.

## What the scripts did

Each of `drive-move-to-platform-account.mjs` and `drive-move-to-shelter-account.mjs` had its own identical walk. Every
item that was not a folder or a Google-native document went into `files`, and `--apply` copied all of `files`.

## What they do now

Both list through one `walkTree` in `scripts/lib/drive-move-guards.mjs`. A dump goes to a separate `dumps` list, so it
is not uploaded, not counted against free space and not waited for by `--go-live`. The dry run, `--apply` and
`--go-live` each print every skipped path.

**Skip, not refuse:** a refusal part-way through a long unattended move is worse than a skip that says what it left.
There is no flag to carry a dump; `backup.mjs` is how a backup is put somewhere.

**"Is this a dump":** the name contains `.dump` with no letter after it. That covers `.dump.age`, the plaintext `.dump`
from before encryption, and a renamed twin. Folders are still copied, so an emptied `Admin/Backups` arrives empty.

## Where the guard belongs

In one shared place. The scripts shared no walk, so the walk was moved into the library rather than writing the rule
twice (the fault `backup-folder.mjs` was written to avoid). `drive-move-guards.test.mjs` runs the real walk and fails
if either script stops using it, builds its own file list or gains a second download.

## Dumps only, not "anything secret"

Rejected: skipping every `.age` file (an encrypted file may be a shelter's own document), and `.env` or key files (none
has ever been seen in a shelter's tree, and a wrong skip silently leaves a real file behind). The fault was the database.

## Not covered

`drive-copy-tree.mjs` (copies a tree within one account) and `drive-partition-tree.mjs` do not use this walk.
`drive-copy-tree.mjs` made the UAT tree, whose id map lists 16 production dumps under `UAT/Admin/Backups`.

## Counting the copies (the planner's half)

From the id maps (kept outside the repo; their README says which is which):

| Where | What the map says went there |
|---|---|
| source (foundation) account, the original tree | the originals, 16, 5 to 18 November |
| source account, the UAT copy of the tree | 16 (October onward) |
| the Director's personal account (5 December move) | 16 |
| platform account (6 December move) | 16, since trashed under `#bktok` |

A map records what was copied, not what is still there. Run from the main checkout, read-only. Save as
`_count.mjs` at the repo root, run, delete:

```js
import { google } from "googleapis";
import { loadEnv } from "./scripts/lib/env.mjs";
const [name, p] = process.argv.slice(2), env = loadEnv(name);
const auth = new google.auth.OAuth2(env[p + "_CLIENT_ID"], env[p + "_CLIENT_SECRET"]);
auth.setCredentials({ refresh_token: env[p + "_REFRESH_TOKEN"] });
const drive = google.drive({ version: "v3", auth }), n = { live: 0, binned: 0 };
let pageToken;
do {
  const { data } = await drive.files.list({ q: "name contains 'lannacare-production-'", fields: "nextPageToken,files(name,trashed)", pageSize: 1000, pageToken });
  for (const f of data.files ?? []) if (f.name.includes(".dump")) n[f.trashed ? "binned" : "live"]++;
  pageToken = data.nextPageToken;
} while (pageToken);
console.log(p, n);
```

```powershell
node _count.mjs production GOOGLE_OAUTH
```

```powershell
node _count.mjs production BACKUP_GOOGLE_OAUTH
```

The first is the source account, the second the platform account. The Director's account has no token we hold: someone
signed in to it searches Drive, and the bin, for `lannacare-production-`.

**A clean answer:** platform account, `live` is only what the configured backup folder holds
(`check-backup-reach.mjs --env production` reports the same number and no strays); source account and the Director's
account, `live: 0`. Anything above that is a copy nobody prunes. Removing any is a separate decision.

The same script run once with this worktree's **test** credentials saw 32 live and 12 binned production-named dumps.
Which account those credentials act as was not checked, so that is a lead, not the count.
