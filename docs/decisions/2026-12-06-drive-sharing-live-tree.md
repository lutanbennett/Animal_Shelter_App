# The Drive sharing check now measures the live tree (#dvtwo)

**2026-12-06.** Operator tooling only: no UI, card, migration or release note.

## What was wrong

`scripts/drive-sharing.mjs` read the **environment's** Google account and root from `.env.<env>`. The app reads the **shelter's own**
from the database (`decideCredentials()` and `decideRootFolder()` in `src/lib/google/shelter-drive-decide.ts`). After the move on
2026-12-05 the two differ, so `--env production` returned a clean `anyone-shared 0` with exit 0 about the abandoned copy.

## What it reads now

- **`--shelter <key>` is required** (or the old reading, explicitly, as `--environment-account`; giving neither or both is refused, exit 2).
  No default, so a clean figure can no longer come from the wrong tree by omission.
- With `--shelter` it reads that shelter's row, then calls the app's own `decideCredentials()` and `decideRootFolder()` (loaded through
  the repo's `test-support/resolve-hooks.mjs`, so there is no second copy of the logic). The header line says whose account and root it
  measured, and whenever the environment's root differs from the shelter's it prints **both ids** and which one it measures.
- A shelter with a stored account needs `DRIVE_CREDENTIALS_KEY` in the environment file; without it the script refuses and measures
  nothing. Report, `--remove`, `--restore` and the production refusal are otherwise unchanged.

## The live figures (report only, nothing changed)

| When | Environment | Shelter | Account | Root | Walked | `anyone`-shared | Failed |
|---|---|---|---|---|---|---|---|
| 2026-12-06 | production | `lanna` | `cooperjaidee09@gmail.com` (its own stored account) | `1VbdQ_mi1KRgJque_WAgMjrOrvT2Egrfd` | 366 folders, 1,015 files, 0 shortcuts | 0 / 0 / 0 | 0 |
| 2026-12-06 | dev (`test`) | `lanna` | the environment account (dev `lanna` has no account of its own: `uses_environment_google`) | `1gEAHO9t1E4VqsXXLcHmpUdWBGF0pXADU` | 76 folders, 82 files, 0 shortcuts | 0 / 0 / 0 | 0 |

The production run's own first line was `NOTE: the environment's root (170MwT_wbLbdt0p5Z2BLKGnYB0AigsZ21 …) is NOT this shelter's root
(1VbdQ_mi1KRgJque_WAgMjrOrvT2Egrfd …)`: the fault, caught by the fix. Production was run from the main checkout, which holds
`.env.deploy.production`; the script is read-only there. **The live tree carries no `anyone` permission.** (1,015 files is the figure
the move records; the old copy has 1,019, which are not the same files.)

## The five sharing records

There are **five**, not the six the backlog item said: `2026-11-10-drive-unshare`, `2026-11-12-drive-sharing-production-report`,
`2026-11-13-drive-lockdown-confirmation`, `2026-11-19-drive-scope`, `2026-11-19-script-fault-sweep`. Each now ends with one dated
addition naming the account it measured and pointing here. None was rewritten; each was right for its tree. Four test plans cite the
script too (`drive-links-app-served`, `drive-lockdown-confirmation`, `drive-sharing-report-production`, `drive-unshare`); they are
checklists and were **not** touched, since `check-test-plan.mjs` reads them.

## The old tree and the reversal maps

- **What it is:** the foundation-account tree (root `170MwT_wbLbdt0p5Z2BLKGnYB0AigsZ21`, 366 folders, 1,019 files, `lannaanimalfoundationbwm@gmail.com`) is the staging source and is **kept**. The abandoned copy is the Director's (`lannacareforanimals@gmail.com`, 1,015 files, made 2026-12-05).
- **Where the id maps are** (they are the reversal path; they list real production ids, so they stay out of git):
  `C:\Development\Animal_Shelter_App\.local\drive-move-production\` holds
  `PRODUCTION-lanna-foundation-to-director-2026-12-05.jsonl`, `PRODUCTION-lanna-foundation-to-cooperjaidee-2026-12-06.jsonl` and a
  `README.txt`; a loose copy, `drive-move-map.production.lanna.jsonl`, sits in the main checkout's root. **Both are on one machine and
  nowhere else.** The backlog item said `.local/drive-move-production/` was the only copy; the second one is the loose file.
- **Owner:** the Director's copy can only be cleared by her (see `2026-12-06-drive-move-to-platform-account.md`: delete first,
  disconnect second, trash not purge). The foundation account and the maps are Lutan's. **A named owner and the date are his to give;
  nothing here sets either.**

## What to trash, and what to keep (corrected 2026-12-06 after Lutan's answer)

**An earlier version of this section proposed trashing the foundation-account tree. That was wrong and is withdrawn.** Lutan, 2026-12-06:
the foundation account (`lannaanimalfoundationbwm@gmail.com`, which he calls "lannacare") is the **staging account the files were copied FROM**, and
it **stays intact**. The copy to trash is the one in **the Director's personal account (`lannacareforanimals@gmail.com`)**, made on 2026-12-05
and abandoned because that account had no room. There is a second reason to keep the foundation account: two `platform_content` rows and
the product site still read files from it (`2026-12-06-drive-move-to-platform-account.md`, "What was deliberately left behind").

- **Keep:** the foundation account's tree (the source of the 2026-12-06 move and the reversal path), and the live copy in `cooperjaidee09`.
- **Trash:** the Director's copy only, 1,015 files. **Owner: Lutan** (named 2026-12-06). **This is the urgent one: her account is out of room**
  (Lutan, 2026-12-06), so it is not held back for the foundation-tree questions. Because the foundation tree stays as the source, none of
  these block it: the maps and the four-file gap (1,019 foundation vs 1,015 live) matter only for ever touching the foundation tree. What it
  does need: the live `cooperjaidee09` tree is working in normal use (it holds the same 1,015 files, measured 2026-12-06), and a date no earlier
  than Lutan's **2026-12-08**. Trash, never purge: Google keeps trashed files 30 days. Copy the maps off the machine anyway; it is cheap.
- **Method (corrected 2026-12-06; an earlier wording, "the app cannot do it", overstated):** **no existing script can reach her account, and her credential is
  recoverable from the pre-go-live backup.** `shelter_drive_credentials.shelter_id` is a primary key (0404), one row per shelter with no history, and go-live's
  upsert (`drive-move-to-platform-account.mjs:232`, `on conflict (shelter_id) do update set … refresh_token_enc = excluded.refresh_token_enc`) overwrote
  the **live** row with `cooperjaidee09`'s. "The live row is gone" is not "the credential is gone": dumps include `shelter_drive_credentials`
  (`EXCLUDED_AUTH_TABLES` in `scripts/lib/backup-crypto.mjs:15` leaves it in) and the move required a backup under six hours old, so a dump holding her row
  was taken on the morning of 2026-12-06. That the dump still exists is inferred from the prune policy, **not verified**. I read production on 2026-12-06:
  the one stored row is `cooperjaidee09@gmail.com`, updated 11:15 UTC, and no environment variable names her account.
  **Two paths, and the choice is Lutan's, a trade rather than a technicality:** **(a) she trashes the one folder** (three clicks, two minutes of her time, no
  credential handled). The copies were made with her own token, so they are in her My Drive; the 2026-12-05 map has one `root` entry, the folder
  "Production" (365 folders, 1,015 files). **(b) without her:** restore that morning's dump with his age key, lift her row, decrypt with
  `DRIVE_CREDENTIALS_KEY`, trash the tree with a script that does not exist yet. Several hours, a live credential of her personal account in play, and it
  fails outright if her consent has since been revoked (not established), so it can end at (a) anyway. (b) is only for when her time is the scarce thing.
  **Corrected 2026-12-08 (#clmod):** do **not** revoke the app in the shelter's Google account (`lannacareforanimals@gmail.com`). Photo storage no longer
  reads it (the app reads `cooperjaidee09`), but the shelter's **calendar** is connected through it, so revoking would stop vet visits reaching the calendar.
  Google sign-in is the only way into the app.
- **Trashing frees no space.** Google counts trashed items against the quota until they are purged, so "Move to trash" on about 1.12 GB frees
  nothing at first. The sequence: trash the folder, check a resident's photos still load (the app reads `cooperjaidee09`), leave it in the Trash
  a few days, then empty the Trash deliberately if she needs the room before 30 days. **Do not use "Delete forever" the same day as the trashing.**

## Not done, and why

- `drive-remap-ids.mjs --apply` was never run, and no `check-drive-leftovers` remedy was taken.
- Nothing in any Google account was changed, moved, shared or deleted.
