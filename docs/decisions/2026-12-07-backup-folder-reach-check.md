# A check that the backup token can reach its folder (#bktok)

**2026-12-07.** `node scripts/check-backup-reach.mjs [--env production]`.

- **A separate script**, not part of `check-backup-folder.mjs`: that one is offline and must keep running with no
  credentials. This one calls Google, takes about 7 seconds, and is read-only (`files.get`, `files.list`).
- **Not in CI or `gates.mjs`.** The gates must not depend on a network call or a token CI does not hold.
- **A missing credential is NOT CHECKED, not a failure**, and so is an unreachable network. Exit 1 means Google
  answered and the folder cannot be reached with the configured token, or production's folder has had no dump for
  48 hours. A 404 is worded as a wrong setting on this machine, never as backups having stopped.
- It uses `BACKUP_GOOGLE_OAUTH_*` only, as the job does. On failure it lists every folder named `Backups` the token
  can see, with its place and contents, because the name does not identify one.

## Measured with it

Production, token `cooperjaidee09`: the live folder (`1Cq5cRP...`, My Drive) holds 15 dumps, newest
`2026-12-06T2000Z`. The folder under `Production (lanna) / Admin` (`1t1S7tR...`) holds 16, dated `11-05T1317Z` to
`11-18T2000Z` (the item said the newest was 11-05; that was wrong). The two sets of names do not overlap.
The item's "31 dumps" is the two folders added together.

`.env.deploy.production` on the operator PC named the old account's folder and now names the live one.

## The 16 dumps were identified, not deleted

Two folders share a name and one of them is every current backup, so a script that deletes by finding "Backups" is one
slip from the worst outcome. The stream was told not to delete. They are age-encrypted, so this is misplaced data, not
a disclosure. They are **not** copies of anything in the live folder; whether another copy of them exists elsewhere was
not established.

## Not established

The folder id the Pi and the production Worker are each configured with. The Pi's is consistent with the live folder
(a dump arrived there overnight) but was not read.
