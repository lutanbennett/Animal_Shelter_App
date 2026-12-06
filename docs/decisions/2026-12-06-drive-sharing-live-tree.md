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

- **What it is:** the foundation-era copy, root `170MwT_wbLbdt0p5Z2BLKGnYB0AigsZ21`, 366 folders and 1,019 files, in
  `lannaanimalfoundationbwm@gmail.com`, plus the Director's personal-account copy from 2026-12-05 (1,015 files). Unreferenced by the app.
- **Where the id maps are** (they are the reversal path; they list real production ids, so they stay out of git):
  `C:\Development\Animal_Shelter_App\.local\drive-move-production\` holds
  `PRODUCTION-lanna-foundation-to-director-2026-12-05.jsonl`, `PRODUCTION-lanna-foundation-to-cooperjaidee-2026-12-06.jsonl` and a
  `README.txt`; a loose copy, `drive-move-map.production.lanna.jsonl`, sits in the main checkout's root. **Both are on one machine and
  nowhere else.** The backlog item said `.local/drive-move-production/` was the only copy; the second one is the loose file.
- **Owner:** the Director's copy can only be cleared by her (see `2026-12-06-drive-move-to-platform-account.md`: delete first,
  disconnect second, trash not purge). The foundation account and the maps are Lutan's. **A named owner and the date are his to give;
  nothing here sets either.**

## Proposal for Lutan (a proposal, not a decision)

*Settle the move on **2026-12-08** (Lutan chose this date on 2026-12-06, replacing the proposed 2026-12-20), provided the live tree has read clean on that day (re-run
`node scripts/drive-sharing.mjs --env production --shelter lanna`). Then, in this order: (1) copy the two maps off this machine,
somewhere private you control; (2) trash, never purge, the foundation-era tree `170MwT_…` in `lannaanimalfoundationbwm@gmail.com`;
(3) ask the Director to trash her copy while her consent still stands; (4) only then disconnect.* **What is lost if it is wrong:**
the reversal path. Trash keeps a file 30 days, which is the margin between a mistake and an incident. **Name the owner of step 2
(you?) and answer yes, a different date, or not yet.**

## Not done, and why

- `drive-remap-ids.mjs --apply` was never run, and no `check-drive-leftovers` remedy was taken.
- Nothing in any Google account was changed, moved, shared or deleted.
