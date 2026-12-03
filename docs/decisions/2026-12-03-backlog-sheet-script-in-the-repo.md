# The backlog spreadsheet script lives in the repo (`#blsht`)

**Where:** `scripts/make-backlog-sheet.mjs`, sibling of `scripts/gen-backlog.mjs` (the HTML page). They share no code on purpose.

**Which copy:** the scratchpad `make-backlog-sheet.mjs`, 15,359 bytes, modified 2026-12-03 10:00, to the minute the Desktop `Cooper Jaidee backlog.xlsx`/`.csv` were written. The 23 KB `.local/gen-backlog-sheet.mjs` (2026-11-28) is five days older and was NOT ported; it was renamed `.local/STALE-DO-NOT-USE-gen-backlog-sheet.mjs.txt` so it cannot be run (gitignored, so not in the diff). The first commit holds the script byte for byte, before any change.

**Where the descriptions live:** `scripts/backlog-sheet-rows.json`, keyed by item id, values `[area, next step, waiting on, expected]`. Not in the backlog line: it is already long, the wording is written for a different reader, and the `backlog` branch is edited by another process. All 47 rows in his 2026-12-03 csv match the JSON byte for byte (area, next step, waiting on, expected).

**Dependency:** `exceljs` added as a devDependency, because the file he opens is the `.xlsx`. Cost: `package.json` changes, so CI's `audit` runs for real on this PR (advisory only, cannot block).

**The assertions are load-bearing:** open count equals parsed titles; every open item has a row; no row belongs to a closed item. Against today's `docs/backlog.md` the second one correctly refuses: 11 items filed since 10:00 (`updct snam2 lnkbr mhtml acctm fqcon lntgt gtsco gtmod gtsyn btsz2`) have no description yet. They are his wording to write, not guessed here. Run against `origin/main`'s backlog as of 10:00 the script writes 48 rows.
