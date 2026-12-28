# Slip match loader: held-back matches, and the one-slip move (#slgap t11, t12)

- **Three bills are never filed from the v3 sheet** (`LEAVE_BILLS` in `scripts/load-slip-matches.mjs`). t13 found their slips were wrong and took them off; the sheet still carries the matches, so an unchanged re-run would have put them back. They are bill ids in code, not a flag, so a forgotten flag cannot reload them. t13's new matches are made another way.
- **`--move <from>:<to>`** (sheet bill numbers) re-files one slip: the one the sheet matches to `<to>` that is filed on `<from>`. Anything other than exactly one such slip is reported and nothing is written; a second run says "already moved". Only `owner_id` and `date_taken` change; the Drive file keeps its name, which carries the old bill's day.
- **A worktree has no `.env.deploy.production`**, so this script reads it from the main checkout (`loadEnv`'s optional second argument). No other script does.
