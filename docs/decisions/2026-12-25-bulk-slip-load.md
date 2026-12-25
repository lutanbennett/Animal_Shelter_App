# Bulk slip load (#bphfl t10)

`scripts/load-slips.mjs` files the Director's payment screenshots as payment slips on the bills already in a database. No migration.

- **Matching is the t6 ladder over the bills in the database**, not the converter's CSV: same day and amount, supplier as the first rung (`scripts/lib/slip-review.mjs` `classify`). Only rungs 1 and 2 load. Rung 3 (amount differs), possible matches, wages, lump repayments, income and non-slips never load: a slip on the wrong bill reads as proof.
- **The t16 rule.** The slip's reference goes in `attachments.slip_ref`. `public.slip_ref_exists()` is asked for each slip at write time as well as in the plan, so a stopped run or the app filing the same slip cannot double it. Two images sharing a reference are not dropped: the matcher is run with references hidden, and the second is written with `slip_ref_both_reason` for a person to confirm.
- **A slip with no reference** is found again by a `slip-<first 10 of md5>` tag in its file name.
- **Production copies the image** from the BWM Drive account (the environment's own `GOOGLE_OAUTH_*`) into the shelter's own Drive, `Finances/Bills/<yyyy>/<yyyy-mm>`, on the account the app uses (`shelter-drive.mjs`). Dev records `dev-local:<md5>` and moves nothing.
- **Unmatched slips** are written, on `--apply`, to `.local/slip-match-PERSONAL-DATA/slips-unmatched-PERSONAL-DATA.csv` as `#slgap`'s input. The console prints counts only.
- **Proof on dev**: invented slips and two invented bills; first run wrote 2, second run matched 0 and found 2 already there. Real slips were not matched on dev (dev bills are not the loaded ones).
- **Production run is NOT done in this PR.** A worktree has no `.env.deploy.production`. The planner runs, bare: `node scripts/load-slips.mjs --env production` (counts), then `node scripts/load-slips.mjs --env production --apply`.

## Review fixes (same day)
- **A held reference is not "this slip is there".** `refVerdict` (`scripts/lib/slip-load.mjs`): own `slip-<md5>` tag held = there; reference held only by files with no loader tag (the app filed it) = there; held only by loader files with another tag = a second image, loaded with `slip_ref_both_reason`. The plan and the write-time check use the same function. Only the first image of a reference is matched (two photos of one payment would otherwise want the same bill and both be parked); the others take its bill.
- **Download is checked**: status and the file's md5, so an error page is never filed as a slip.
- **Insert failure after upload** trashes the Drive copy, unless a row already points at it (the outcome may be unknown).
- **Tokens renew**: `driveOn` renews a minute before expiry and once on a 401; the BWM download uses the same client. Behaviour is otherwise unchanged (`shelter-drive-renew.test.mjs`).
