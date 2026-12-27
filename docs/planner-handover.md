# Planner handover — edition `813`, 2026-12-27

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `812`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged. Everything in `812` and earlier stands unless this edition says otherwise.

## Streams covered

`812` already listed the seven plan-24 streams that count towards this edition (page-speed to big-pages, #2837–#2844). Fifteen more planned streams have merged since then, so this edition covers twenty-two, well past nine. It was owed from plan 25's third batch on; the planner kept setting up batches instead of writing it.

| Stream | PR | tokens | band |
|---|---|---|---|
| explorer-cards | #2846 | 153,030 (under) | 180–230k@sonnet-5-5/low |
| xprpt-subject-10 | #2847 | 182,846 (under) | 190–265k@sonnet-5-5/low |
| vtmod-design | #2848 | 209,103 | 145–215k@sonnet/low |
| xprpt-subject-11 | #2849 | 208,335 | 190–265k@sonnet/low |
| logo-store | #2850 | 193,847 | 170–230k@sonnet/low |
| xprpt-subject-12 | #2851 | 213,640 | 190–265k@sonnet/low |
| cfsiz-pdf-plan | #2852 | 233,126 (over) | 170–230k@sonnet/low |
| cfsiz-manual-out | #2853 | 319,822 (rescoped) | 170–290k@sonnet/low |
| cfsiz-wording-lazy | #2854 | 305,110 | 250–320k@sonnet/low |
| hdfls-status | #2855 | 200,223 (over) | 146–175k@sonnet/low |
| xprpt-subject-13 | #2856 | 206,832 | 190–265k@sonnet/low |
| pdunt-console | #2857 | 246,701 | 200–270k@sonnet/low |
| wlcme-script | #2858 | 213,854 | 145–215k@sonnet/low |
| trnam-names | #2859 | 225,310 | 190–265k@sonnet/low |
| pirdo-readonly | #2861 | 271,485 | 260–330k@sonnet/low |

- Every figure comes from the PR's `stream-usage:` comment, read on 2026-12-27. All fifteen have one. The plan-24 seven are in `812`.
- refile-loaded (#bldat t4) opened no PR, because its work had already merged as #bldat t7. It does not count.
- **Readings worth acting on:**
  - **Three explorer subjects in a row read 206–214k**, against 190–265k. That row is right for explorer subjects.
  - **hdfls-status read 200k** against the ordinary row (146–175k), although the cause and the file were handed over. Its dev proof needed a product-admin sign-in, so price a status-page change at the medium row.
  - **cfsiz-pdf-plan read 233k** for a meter fix plus a design note. It ran three ~10-minute trial builds to measure the PDF saving. A brief that asks for one measured figure should say "one build each, before and after".
  - cfsiz-manual-out is `rescoped=yes`, because the planner sent it a finding mid-flight. Not a band reading.
- **The counter for `814` starts at 0.** Plan 26 batch 3 (mulng-lao, hmexm-hide, crshd-cr08) is running and will count towards `814`.

## Where things stand

- **Plan 24 finished** (batch 3: explorer-cards, xprpt-subject-10; refile-loaded found its work already shipped).
- **Plan 25 finished**, three batches, seven streams, all merged (#2848–#2854).
- **Plan 26 (2026-12-27): batches 1 and 2 merged (#2855–#2861); batch 3 is running.** Mode: **he starts each batch**, and he says "start the streams" for each.
- **`.plan-day.md` still describes plan 24.** Overwrite it at the next `/plan-day`.
- **The app refuses to start sessions on a turn the app itself began**, and says why: *"Start sessions only on the user's own words to you here; this turn runs an automated event."* When he asks for the streams while worktrees are still installing, wait for them **inside that same turn** (a foreground wait loop), then start. A later turn is an automated one and is refused.

## New rule this edition (merged, #2862)

- **A stream runs the gates once.** After a clean `worktree.mjs sync` that touched none of its own files, it pushes and lets CI check the new head. It re-runs locally only after resolving a conflict by hand, when the merge changed one of its files, or while fixing a red CI. Lutan asked for it after streams re-ran the gates up to four times each. Decision: `docs/decisions/2026-12-27-gates-once-then-ci.md`.
- **The planner's own brief assembly does not include block I** of `brief-blocks.md`; it uses a shorter finishing line. That line now carries the same rule. **When you change block I, change the shorter line too.**

## Production

- **Migrations, measured 2026-12-27 with `--status --env production`:** `0639`–`0641` are already applied. **Seven are pending: `0642`–`0648`** (five explorer subjects, the review-hub count, the Translations names). The runner applies every pending file, so one apply is seven files. `812`'s "0639–0643 pending" is superseded.
- **#bldat is closed** (his yes). The production re-file dry run read: 0 to move, 1,294 loaded bills in place, 52 undated left in `Bills/Undated`.
- **Lutan's own steps:**
  - **The logo Worker deploy from #2850.** It creates the store `lanna-logo-logos` and deploys the logo program. The two commands are in #2850's body. Give them to him only when he is ready to run them. After that, the planner times 10 first loads (#lgcch t8), and then he checks the release email (t7).
  - The production Worker deploy that carries #2854 (no language built into the program, upload 23,683 KiB on test) and #2861 (read only when the Pi is lost).
- **After the next release:** run `node scripts/check-production.mjs scheduled-writers`. If `holding-drain` reads ok, close #hdfls t1.

## Settled with him this edition (do not raise again)

- **The public site serving without the Pi has been tested before.** Signed-in pages failing without the Pi are known. Never propose testing either. What he wants is #pirdo, which is now built (#2861).
- **The welcome video script is approved** (#wlcme t2 ticked). t3, the recording, now waits only on #hmexm (batch 3).
- **The vets module design** (#2848) needs no new card exception. Its six questions are #vtmod t2 and are his, starting with: "may the vet card mean only animals that visited their clinic?" (recommended: yes).

## Backlog changes made this session (each with his yes)

- #bldat closed. #pirdo filed (Read only when Pi lost, two tasks; both done in #2861). #wlcme t2 ticked and t3 unblocked.

## Asked or offered, and not answered

- **Findings from streams, not filed. Offer each to him; file nothing without his yes:**
  - The donation receipt's seal image is in the program twice, about 170 KiB each (#2853, #2854).
  - The manual's Report explorer topic has no lines for the new subjects (#2851 onwards).
  - Two more worker jobs nobody watches: `health-snapshot` and `holding-daily-notice` (#2855).
  - The dev login `dev-signin-admin` is now a product administrator, so it cannot stand in for a shelter Admin (#2855, #2857).
  - On dev, the console checks every shelter's website on load. With about 20 dead test addresses it stalls saves and logs people out. Cause not established (#2857).
  - The app's Thai uses two words for "card": `การ์ด` and `บัตรสิทธิ์` (#2858).
  - The #hdfls item line still says nothing watches the job (#2855).
- **#hdfls question for him:** should a shelter with no Drive count as failed in the held-documents job? The stream recommends no.
- Everything under this heading in `812` is still unfiled.
- **People:** a Thai speaker's read (every explorer subject since 0642, the welcome script); a Lao speaker's read (all Lao, including what mulng-lao is writing now).

## Owed by the planner

- **`/clean-streams`:** every plan-24, plan-25 and plan-26 batch 1–2 worktree, plus this edition's own and `gates-once`. All fifteen PRs above have their usage comment.
- **Republish the backlog page:** run `bills-tally`, then `gen-backlog.mjs`, then the grep check, then publish to the existing artifact.
- **When batch 3 merges:** that ends plan 26. Then measure the day's streams the next morning.
- Lutan's own steps from `810` still stand.
