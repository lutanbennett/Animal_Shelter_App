# Planner handover — edition `816`, 2026-12-29

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `815`.** The epic rule, the bring-forward exception, the one-migration-per-batch rule and gates-once are unchanged. Everything in `815` and earlier stands unless this edition says otherwise.

## Streams covered

Plan 30 batch 3 and plan 31 batches 1 and 2, plus cbcch-chart from batch 3, which merged before this edition was written. Every figure was read on 2026-12-29 from the PR's `stream-usage:` comment. All ran on `claude-sonnet-5-6` at `low`.

| Stream | PR | tokens | band (brief) |
|---|---|---|---|
| sblog-live | #2914 | 206,269 | 146–175k@sonnet-5-5 (band does not apply) |
| ostry-story | #2915 | 301,796 | 200–270k@sonnet-5-5 (band does not apply) |
| pgchk-t5 | #2917 | 288,216 (rescoped) | 145–215k@sonnet-5-5 (band does not apply) |
| cbcch-loader | #2921 | 214,000 | 200–260k@sonnet-5-6, **in** |
| cfbil-diet | #2922 | 236,247 | 220–290k@sonnet-5-6, **in** |
| cbcch-form | #2923 | 279,193 (rescoped: matched the loader's names) | 200–260k@sonnet-5-6 |
| pgchk-ui1 | #2925 | 229,261 (compacted, rescoped: not a reading) | 260–330k@sonnet-5-6 |
| phorg-check | #2927, #2929 | 249,538 then 286,078 (rescoped: t7 reworded mid-flight) | 220–290k@sonnet-5-6 |
| onebx-bills | #2926 | 258,006 | 200–260k@sonnet-5-6, **in** |
| lngav-console | #2928 | 224,175 | 180–240k@sonnet-5-6, **in** |
| cbcch-chart | #2931 | 238,279 | 220–290k@sonnet-5-6, **in** |

- **The first bands labelled `@sonnet-5-6` held: five clean readings, all five inside.** Ordinary streams priced at 200–260k read 214–258k. A schema PR with one reader (cfbil) read 236k against 220–290k.
- **The floor (`tokens − messages`) reads 110.8–115.3k** across the eleven, against 111.9–113.4k in `815`.
- **Not yet in the skill's table.** Re-banding to sonnet-5-6 is still owed (below). Use the plan-31 bands meanwhile: ordinary 200–260k, schema with readers 220–300k, page check with Lutan 260–330k.
- **The counter for `817` starts at 0.** pjmon-month and lngav-buttons (plan 31 batch 3) are running and count towards `817`. cbcch-chart is covered here.

## Where things stand

- **Plan 31 (agreed 2026-12-29, "Yes, all twelve"; restructured the same day, below).** Batches 1 and 2 merged. Batch 3: cbcch-chart merged (#2931); pjmon-month (port 3002, carries **0663**) and lngav-buttons (3005) are running.
- **Batch 4 is next: pgchk-ui2 (#pgchk t125, part 2: Admin, Assistant, Home, Home for each role), pgchk-t6, pgchk-t7, started together with Lutan in each.** t7 was not in the agreed twelve; it was added because batch 4 needs a third task. **Tell him at setup.**
- Mode: **he starts each batch**; he has said "start the streams" for every batch today, and the planner started them with the dials set.
- **Not reached today:** #almut t1, #stkjb t2, #y1dqu t3+t4, #ostry t7 (no migration slot); #gotxt t3 (quiet PC); #drtre t3 (his decision); #phorg t8 (added today, the profile picture picker; Speed epic, next plan).

## Decisions taken in this stretch

- **Page checks are now a FOURTH BATCH of three, run all at once with Lutan** (2026-12-29: *"3 batches of streams and then a 4th batch of 3 of these items"*, *"All three at once"*, *"That way I can block out time for reviews rather than having them block work that you can get on with"*). Batches 1–3 carry no #pgchk task. It is in `.claude/skills/plan-day/SKILL.md` (#2924). **It replaces "one #pgchk per batch".**
- **The UI part of every page check is a conversation with Lutan in the stream** (`docs/page-checks/README.md`, #2920). After pgchk-ui1 he said: *"definitely a human collaborating for UI is important, a lot of things were fixed"*.
- **#phorg t7 reworded** (Backlog session, his yes): ask once per page for all its pictures; done when all of Panda's pictures show on her edit page within 5 s on production. **#phorg t8 added** (the profile picture picker).
- **#pvfnc filed with his yes:** `public-views` should skip an anon function only another stream's unmerged migration grants, as it already does for views; and "no answer" is not "public".

## Production

- **A release now carries 0651–0662**, and pjmon-month adds 0663 (production read in `815`: 651 applied, 0651–0657 pending; 0658–0662 merged since). **0656 and 0658 must reach production before their code** (from `815`). **0657 must reach production before cbcch-form's code** (#2923).
- **Owed by the planner after the next release:**
  - #9b0vq t4: open `/management/cashflow` with a six-month window on production (0660, #2922).
  - #phorg t7: read the permission check's average and Panda's edit page on production (0661, 0662).
- **Still Lutan's:** the production Worker deploy with `--secrets`, the phfst-cache deploys, the post-release checks from `815`. #drtre t3 is still held for his decision.
- **pgchk-ui1 left two checks a person must do after the release:** the Password page with a real Google sign-in (only the name box shows), and the keyboard staying down on a real phone.

## Incident worth knowing

- **2026-12-29: one stream's dev migration turned every other PR red.** phorg-check applied 0662 to the shared dev database before its PR; `public-views` failed #2926 and #2928 on two new anon functions. Fixed when #2929 merged with the functions listed. **The skip for a foreign branch's views (#dtmdv) never covered functions; that is #pvfnc.** Until it is built: a stream whose migration adds anything anon can reach applies it to dev just before its PR and merges quickly, and the others wait, sync and let CI re-run.
- **Streams ended turns "waiting" on gates or a check four times today** (cbcch-form, pgchk-ui1, lngav-console, pjmon-month). Nothing wakes them; each needed a planner nudge. Block I already says it; it is not being obeyed under load.

## Asked or offered, and not answered

- **Findings from streams, not filed. Offer each to him one at a time; file nothing without his yes.** Everything under this heading in `815` stands, except: **the password page's bills subtitle is FIXED** (#2925). New:
  - Blood tests have no edit screen, so a typed value cannot be corrected (#2923).
  - `check-audit-undo.mjs` fails in its own setup on dev: `user_roles.shelter_id` is empty (#2923).
  - `scripts/pi/check-self-update.mjs` fails on Windows (missing temp file); passes in CI (#2923).
  - CI's `changes` job hit its five-minute limit once (#2923).
  - `set_shelter_languages()` / `get_shelter_languages()` are unused since #2928; removing them is a migration.
  - A white cell reported as a percentage by one lab and a count by another charts as two lines (#2931; fits #cbcch t6).
  - Renaming a project's Drive folder when its date changes: pjmon-month will report whether the app does it.

## Owed by the planner

- **`/clean-streams`:** the cbcch-chart, lngav-console, onebx-bills and phorg-check folders, pgchk-ui1's if Release has not removed it, then batch 3's.
- **Republish the backlog page** (`bills-tally`, `gen-backlog.mjs`, the grep check, then the existing artifact): owed since `815`.
- **Re-band on sonnet-5-6** in the skill's table, from the five in-band readings above and `815`'s.
- **Next morning:** measure pjmon-month and lngav-buttons from their PR comments.
