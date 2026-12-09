# 2026-12-10, `#mvdmp`: counting the old dump copies. PARTIAL (test credentials only)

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
