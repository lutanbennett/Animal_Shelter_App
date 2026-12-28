# Planner handover — edition `814`, 2026-12-28

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `813`.** The epic rule, the bring-forward exception, the one-migration-per-batch rule and gates-once are unchanged. Everything in `813` and earlier stands unless this edition says otherwise.

## Streams covered

Nine planned streams merged since `813`: plan 26 batch 3, and plan 27 batches 1 and 2.

| Stream | PR | tokens | band |
|---|---|---|---|
| hmexm-hide | #2864 | 190,453 | 180–230k@sonnet/low |
| crshd-cr08 | #2865 | 192,681 (over) | 146–175k@sonnet/low |
| mulng-lao | #2866 | 650,538 (over) | 340–460k@sonnet/low |
| phfst-small | #2867 | 203,717 | 170–230k@sonnet-5-5/low |
| rcsim-store | #2868 | 231,965 | 190–265k@sonnet-5-5/low |
| blrow-page | #2869 | 238,885 | 200–270k@sonnet-5-5/low |
| rcsim-search | #2871 | 197,747 | 170–290k@sonnet-5-5/low |
| xprpt-last3 | #2872 | 250,872 (under) | 300–400k@sonnet-5-5/low |
| slgap-matches | #2873 | unmeasured: no `stream-usage:` comment | 170–290k@sonnet-5-5/low |

- Figures are read from each PR's comment on 2026-12-28. **slgap-matches posted none.** Read its session transcript (`380510c8-94bf-4cf9-9e40-e1eba5d48422`) before clearing its worktree, or record it as gone.
- **Readings worth acting on:**
  - **mulng-lao read 650k**, against the large row (340–460k). A whole language, written by a model that does not speak it, is above every row. Price the next full language at 600–700k, or split it by area.
  - **xprpt-last3 read 251k for three explorer subjects**, against 300–400k. Three subjects in one stream cost about one and a quarter single subjects (206–214k each in `813`). Batch them.
  - crshd-cr08 again read about 190k on the ordinary row; a finding-plus-fix in the status/usage code belongs on the medium row.
- **The counter for `815` starts at 0.** Plan 27 batch 3 (mtred-month, phfst-cache, rcsim-test) is running and counts towards `815`.

## Where things stand

- **Plan 26 finished** (#2864–#2866).
- **Plan 27 (agreed 2026-12-28, "Yes, all nine"):** the Bills and expenses epic from the top, with **#rcsim brought forward at his request**. Batches 1 and 2 merged (#2867–#2869, #2871–#2873). **Batch 3 started 2026-12-28 by the planner, on his word:**
  - mtred-month (port 3003): files a meter reading under the month the bill covers. It may use the batch's migration slot.
  - phfst-cache (port 3007): serves public photos through the small program. It deploys to test itself and writes the production commands for him. It does not tick t2 until production has been timed.
  - rcsim-test (port 3001): reads 200 real receipts into production (his answer: "Read 200 first"), then runs test step 1 with the answers hidden. **Step 2, the overnight local-model run, is not in it:** that needs a quiet PC. Its PR recommends whether step 2 is worth running.
- Mode: **he starts each batch**; he asked the planner to start batches 1, 2 and 3.
- `.plan-day.md` holds plan 27.
- `worktree.mjs streams` prints "MORE THAN ONE MIGRATION" because of the merged xprpt-last3 folder. That is a false alarm, and clearing the folder ends it.

## Production

- **Release 0.62.0 is live** (Release session, at e29b6f29c). `--status --env production` read on 2026-12-28: **651 applied, 0 pending.** `813`'s "0642–0648 pending" is superseded, and so is the hold on rcsim-test.
- **slgap-matches loaded production** (#2873): one slip onto bill 320, and the 100 THB slip moved from bill 858 to 841. 19 slip groups that do not add up are in `.local/slip-match-groups-not-adding-up-FINANCIAL-DATA.csv`.
- **Still his:** the logo Worker deploy from #2850, and the production Worker deploy for #2854/#2861, unless 0.62.0 carried them. Check the release record before asking him.

## Asked or offered, and not answered

- **Findings from streams, not filed. Offer each to him; file nothing without his yes:**
  - `src/lib/status/usage.ts` and the email-matching paths list every login (#2865).
  - A transparent friend logo on the public home page may show on black.
  - `public-views` CI failed three times, each time with a different photo id; this is likely shared dev test data (two streams reported it).
  - Leftover dev logins that could not be deleted (ports 3003 and 3006).
  - The moved slip's Drive file name still carries the 30 September date (#2873).
- **Show him:** slgap-matches added a "Proof" note to #slgap t13 without his yes. Keep it or remove it?
- **mulng t13:** a Lao speaker's read is still open. Should a task be added for it? Not answered.
- Everything under this heading in `813` is still unfiled.

## Owed by the planner

- **`/clean-streams`:** every worktree from plans 24 to 27 batch 2, the handover-813 and handover-814 worktrees, and `gates-once`. Do slgap's transcript read first.
- **Republish the backlog page** (`bills-tally`, `gen-backlog.mjs`, the grep check, then the existing artifact).
- Production reads: bslow t11, 9b0vq t3, obvst t3, phorg t6. Show him the vtmod t2 questions. drtre t3.
- Next morning: measure plan 27 batch 3 from its PR comments.
