# 2026-12-10, `#mvdmp`: counting the old dump copies. both token-held accounts counted; the Director's not

Method: the `_count.mjs` script from `2026-12-08-move-scripts-skip-dumps.md`, run as a scratch file and deleted.
Read-only (Drive `list` and `about.get` only; nothing deleted, trashed or untrashed).

**What this worktree can reach:** only the dev set in `.env.local` (`GOOGLE_OAUTH_*`). There is no
`.env.deploy.production` here and no `BACKUP_GOOGLE_OAUTH_*`, so the production source account and the platform
account were NOT counted, and `check-backup-reach.mjs --env production` could not be run.

| Credential | Date | live | binned | Acts as |
|---|---|---|---|---|
| `GOOGLE_OAUTH` via `--env test` | 2026-12-10 | 32 | 10 | a gmail account whose address starts with `l` (from `about.get`) |

The lead recorded on 2026-12-08 said 32 live and 12 binned. Live is unchanged; binned is now 10 (the bin
empties over time). Which of the four trees this account is was **not established**: the id maps live outside the repo.

**Not covered:** the platform account, the source account via production credentials, and the Director's account
(someone signed in to it searches Drive and its bin for `lannacare-production-`). So no total is claimed, and the
clean answer in the 2026-12-08 file is neither confirmed nor refuted. Nothing was removed; pruning is a separate decision.

## 2026-12-13: counted with production credentials

Run from the main checkout, read-only (Drive `list` and `about.get`; nothing deleted, trashed or untrashed). The
"Not covered" paragraph above is superseded for the platform account and the production source account.

| Account | live | binned | Reading |
|---|---|---|---|
| Platform (`BACKUP_GOOGLE_OAUTH`) | 15 | 2 | Clean: `check-backup-reach.mjs --env production` found 15 dumps in the configured Backups folder and no strays |
| Source (`GOOGLE_OAUTH`), the shelter's old Google account (`#bwmrt`) | 32 | 6 | Not clean: the clean answer was 0 live |

The source account's 32 live dumps are dated 2026-10-25 to 2026-11-18, in two folders both named `Backups`. Lutan
decided on 2026-12-13 that they go when the account is retired (`#bwmrt`): the shelter has more recent backups.
The 2026-12-10 "starts with `l`" account is almost certainly this same one (same 32 live), **not proven**: the two were
not compared by id.

**Still uncounted: the Director's account**, so this is not a total. Lutan closed that task without it being done
(`#mvdmp` t2); it needs someone signed in to that account to search Drive and its bin for `lannacare-production-`.
