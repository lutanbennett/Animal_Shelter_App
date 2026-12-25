# Planner handover — edition `810`, 2026-12-26

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `809`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged. Everything in `809` and earlier stands unless this edition says otherwise.

**Written late, on Lutan's request.** `810` fell due after the fourteenth plan's nine streams. He said "Not now" to it several times, then asked for it on 2026-12-26. So this edition covers plans fourteen to twenty-one: PRs from #2727 to #2806. It is a summary, not a stream-by-stream record. The PR bodies hold the detail.

---

## Where things stand

- **Plans 14–20 are finished.** All nine streams of each were merged. Plan 20 ended with #2799–#2801. Mode throughout: **he starts each batch** ("start the streams").
- **Plan 21 (2026-12-26) is running.** Mode: he starts each batch.
  - Batch 1 merged: water-load #2802, xprpt-subject-7 #2803 (`0639`, "Bills by supplier"), bill-photos #2804.
  - Batch 2:
    - tndrp-check #2805 and lgcch-logo #2806 merged.
    - bills-tidy stopped with no PR: its work needed production reads, so the planner did them (see below).
    - Briefing fault: never send a stream a job that is mostly production reads.
  - **Batch 3 is in flight:** bills-fix-tool (port 3012), xprpt-subject-8 (3013, the batch's migration), pjdat-backfill (3008).
- **Release 0.61.0 is deployed to production** (e9ea12e7e, release session). Batch 1 of plan 21 and later are not in it.
- **Remote Control blocks session starts.** When he is on Remote Control, `start_session` for a worktree is refused. It is accepted when he says "start the streams" again from the desktop app. Say so in one line, and never report a refused start as started.

## Production writes done by the planner, 2026-12-25/26 (each with his yes after a dry run)

- **Base data and electricity:**
  - Properties and electricity accounts: 5 + 5 (#2783).
  - Electricity bills: 70, worth 115,344.85 THB, and the 8 unplaced bills placed (#2788).
  - The held bills went 889 → 978, loaded by their stream (#2784).
- **Slips and corrections:**
  - 117 payment slips filed on bills (#2791/#2792).
  - Bills 639 and 96 corrected (#2790/#2794).
- **Water:**
  - 5 water accounts (#2802).
  - **74 water bills** (bills 1,048 → 1,122; 124 meter readings in all). 3 doubles were held back.
  - **Never re-run that water load:** a dry run after the apply wanted to load the 3 doubles and hold the 74 as questions.
  - Then 2 of the doubles (222 and 10 THB, dated 2026-09-18) were placed on their accounts with `place-electricity-bills.mjs --water`.
- **Bill photos (#2804, `attach-bill-photos.mjs`):**
  - 756 attachments; 739 photos moved to `.local/receipt-photos-PERSONAL-DATA/Done`.
  - 96 photos left: 73 have no bill yet, and 25 match two or more bills of the same date and amount.
  - Uploaded to the shelter's own Drive.
  - **Nobody has yet opened a bill page to see an image.**

## Owed on those, and what bills-fix-tool is building

- **The two placed doubles still say September; both are August.** The 222 fills the Guesthouse meter's gap from 4376 to 4413.
- **The 5,000 THB water-pumping line of 2025-01-06** belongs on the Shelter, which has no meter. The placing tool can't set a property without an account.
- **The 996 reading** (Ed's House second meter, 2025-07) should be 936.
- **His eyes:**
  - The 800 THB water bill of Aug 2025, on Ed's House first meter: 75 billed units against 59 by the meter readings. It may be September plus a charge.
  - Bill 361 is handwritten Thai (`IMG_4106.jpg`). It needs a Thai reader.
  - Receipt 931855 is missing.
- **Meter-chain oddities:**
  - Ed's House first meter jumps 360 → 476 in 2025-07, so a bill may be missing.
  - An account with no reference jumps 265 → 687 in 2026-08, so a bill may be on the wrong meter.
  - The rest are small slips of a few units.
- **#bldat t4:** the dry run of re-filing photos by bill date is now possible; he has not asked for it.
- **Lutan's own steps:**
  - **Production deploy of the logo Worker (#lgcch t7):** after the app's next production deploy, from `logo-worker/`; the command is in #2806.
  - **0639** goes with the next release.

## Asked or offered, and not answered

- **Five findings, not filed:**
  - A doctor link limited to one shelter by `doctors.user_id` being unique (#2799).
  - The CR-30 pages left showing empty on a read failure (#2801).
  - The upload centre's Drive-parent flaw (#2801).
  - The older migrations matching the owner rule: 0608, 0621 and others (#2805).
  - A new shelter host needs a route line in `logo-worker/wrangler.jsonc` (#2806).
- From earlier plans, still unfiled:
  - The dash in the Elsewhere Drive folder name.
  - The remaining unpaged lists (#2782).
  - A `set_label` DB function.
  - Late draft approval overwriting translations.
  - A clinic/reason dimension for the clinic-visits subject.
- **Offer each to him; file nothing without his yes** (`CLAUDE.md`, 2026-12-21).
- **#vtmod t1** (vet module design): he delayed it on 2026-12-26 as non-urgent.

## Usage

- **Not read for this edition.** Many plan 20/21 streams wrote `tokens=unmeasured` (their session lookup returned no token figures). mulng-lao-6 read 291,774 against a band of 150–195k.
- Read the `stream-usage:` comments on #2727–#2806 at the next morning's measurement, and say which are unmeasured.

## Owed by the planner

- **`/clean-streams`:** every merged plan-20 and plan-21 worktree is a leftover. Check each PR's usage comment first.
  - Also `tstbd-detached`: free, nothing beyond main.
  - And this edition's own worktree.
- **`.plan-day.md` records plans 20 and 21 as appended notes; overwrite it at the next `/plan-day`.**
- **Republish the backlog page** after the next sync.
- **The counter for the next edition starts at 0.** Plan 21's batch 3 is the first three streams toward `811`.
