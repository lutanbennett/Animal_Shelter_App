# Planner handover — edition `811`, 2026-12-26

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `810`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged. Everything in `810` and earlier stands unless this edition says otherwise.

## Streams covered (eleven planned streams since `810`)

| Stream | PR | tokens | band |
|---|---|---|---|
| bills-fix-tool | #2808 | unmeasured | 180–230k@sonnet/low |
| xprpt-subject-8 | #2809 | unmeasured (rescoped) | 190–265k@sonnet/low |
| hdfls-ok | #2810 | 155,675 (under) | 180–230k@sonnet/low |
| blimp-corrections | #2812 (+#2814) | 231,889 | 170–290k@opus/low |
| gotxt-nav | #2813 | 237,650 | 200–270k@sonnet/low |
| ainav-catalogue | #2815 | 188,652 (rescoped) | 200–270k@sonnet/low |
| wlcme-panel | #2816 | 171,582 (under) | 200–270k@sonnet/low |
| mulng-lao-7 | #2817 (+#2821) | 265,793 | 250–300k@sonnet/low |
| ainav-ask | #2818 | 191,283 (under) | 200–270k@sonnet/low |
| pdunt-date | #2819 | 184,775 (under) | 190–265k@sonnet/low |
| trnam-codes | #2820 | 168,377 (under) | 180–230k@sonnet/low |

- Figures are each PR's `stream-usage:` comment, read 2026-12-26. All eleven have one. **Seven landed under their band**: the "new surface" row (200–270k) looks high for these small surfaces; re-measure before lowering it.
- The counter for `812` starts at **0**.

## Where things stand

- **Plan 21 finished** (batch 3: bills-fix-tool, xprpt-subject-8, pjdat-backfill; pjdat needed no production write, #pjdat ticked).
- **Plan 22 (2026-12-26) finished, three batches, all merged.** Mode: **he starts each batch**.
  - Batch 1: hdfls-ok, blimp-corrections, gotxt-nav (swap agreed: the tenancy fix was dropped because `0638` was already applied on production).
  - Batch 2: ainav-catalogue, wlcme-panel, mulng-lao-7.
  - Batch 3: ainav-ask (the navigator asks "which of these?"), pdunt-date, trnam-codes.
- **`.plan-day.md` does not yet record plan 22.** Overwrite it at the next `/plan-day`.
- **Auto mode blocks script-written test plans.** ainav-ask and trnam-codes opened `[unfinished]` PRs for it; telling them to write the plan with the Write tool fixed both. Put that line in briefs.

## Waiting on his yes (production, planner's to run)

- **Bill corrections** (`scripts/correct-bills-from-photos.mjs`, dry run done): 60 bills would change, 59 rehearsed clean. **Bill 403 is refused** (its resident is deceased; the record is locked) and stays as it is. 17 skipped on purpose (his leave-alone list, and bills with no or several matches). Apply = the dry-run command plus `--apply --confirm 60`.
- **Migrations:** production has `0639` and `0640` pending, plus `0641` (pdunt-date, applied to dev only). The runner applies every pending file, so one apply is three files. Nothing reads `0641` yet.

## Backlog changes made this session (each with his yes)

- #pjdat ticked. #blimp t46 and t67 ticked, #bphfl closed, #bldat t4 unblocked.
- **#blimp t71 added**: the water fixes (two placed doubles to August; the 5,000 THB pumping line to the Shelter; 996 → 936; his look at the 800 THB Aug 2025 bill).
- A #shrec t8 was filed in error and **deleted** (0638 had already fixed it).

## Asked or offered, and not answered

- **New findings from plan 22, not filed:**
  - `load-bills.mjs` does not compare against bills typed by hand.
  - No check lists pages with no everyday words (partly covered by #2815's tests).
  - Should a shelter with no Drive count as failed in the holding-drain job?
  - The navigator does not turn a financial year into the queue's filter.
  - Which copy of a doubled bill holds the photo (needs a production read).
- Everything under the same heading in `810` is still unfiled.
- **Offer each to him; file nothing without his yes.**
- People: a Thai speaker's read (gotxt-nav, wlcme-panel, bill 361); a Lao speaker's read (all Lao).

## Owed by the planner

- **`/clean-streams`:** all plan-22 worktrees plus bills-fix-tool, xprpt-subject-8, pjdat-backfill and this edition's own. Usage comments are all present.
- **Republish the backlog page** after the next sync.
- **Planner production work, when he asks:** #blimp t71, #mtred t5, #bldat t4 dry run, #obvst t3, #nodoc t48, #pubfm t3.
- **Next batches to consider:** #pdunt t2 (console screen), #trnam t2 (migration), #hmexm, #gotxt t3.
- Lutan's own steps from `810` stand (logo Worker deploy, #lgcch t7).
