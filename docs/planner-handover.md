# Planner handover — edition `820`, 2027-01-02

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `819`.** The epic rule, the bring-forward exception, one migration per batch, gates-once and batch 4 as three page reviews with Lutan are unchanged. Everything in `819` and earlier stands unless this edition says otherwise.

## Streams covered

jyorg-story (carried from plan 39), plan 40 (batches 1–3 and batch 4's reviews) and plan 41 in full: **25 planned streams**. Figures read 2027-01-02 from each PR's `stream-usage:` comment. Not counted, because no plan created them: approve-paging #3057, vwait-schema #3058, photo-once #3059, vwait #3061 (built in the backlog manager's chat), the release and record PRs, gates-once #3051, pimem-proof #3072, pgfix-standing #3076 and this handover.

| Stream | PR | tokens | band (brief) | |
|---|---|---|---|---|
| jyorg-story | #3034 | 250,000 | 190-265k sonnet | rescoped |
| jyorg-schema | #3042 | 217,000 | 190-265k sonnet | rescoped |
| pgfx3-build | #3043 | 258,472 | 170-290k sonnet | in |
| photo-approve | #3044 | 275,006 | 180-240k sonnet | **over** |
| rtmln-draw | #3045 | 242,900 | 220-290k sonnet | in |
| spfav-schema | #3046 | 222,952 | 143-165k sonnet | **over** |
| nf404-errors | #3047 | 176,361 | 145-215k sonnet | in |
| pgown-translations | #3048 | 231,826 | 180-240k sonnet | in |
| spfav-picker | #3049 | 299,639 | 230-310k sonnet | in |
| dclck-dates | #3050 | 202,135 | 340-460k sonnet | compacted |
| pgchk-prescriptions | #3054 | 175,561 | 220-265k sonnet | compacted |
| pgchk-rehome | #3055 | 222,989 | 220-265k sonnet | in |
| pgchk-weight | #3056 | 231,619 | 220-265k sonnet | in |
| stkjb-ticks | #3060 | 181,505 | 170-230k opus-5-5 | in |
| omail-cleanup | #3062 | 221,492 | 146-175k sonnet | **over** |
| rtmln-medical | #3063 | 235,309 | 200-270k opus-5-5 | in |
| rtmln-placement | #3064 | 195,728 | 170-230k opus-5-5 | in |
| phtst-harness | #3065 | 222,880 | 130-160k sonnet | **over** |
| pgfx4-build | #3066 | 284,842 | 270-330k opus-5-5 | in |
| redus-list | #3067 | 228,835 | 145-215k sonnet | **over** |
| pimem-memory | #3068 | 176,697 | 180-230k sonnet | under |
| awdoc-speed | #3069 | 179,586 | 190-265k opus-5-5 | under |
| pgchk-visitsblood | #3073 | 191,948 | 180-240k opus-5-5 | in |
| pgchk-clinics | #3074 | 176,219 | 180-240k opus-5-5 | under |
| pgchk-visitsform | #3075 | 195,182 | 180-240k opus-5-5 | in |

- **13 in, 5 over, 3 under; 4 not band readings** (rescoped: both jyorg; compacted: dclck-dates, pgchk-prescriptions). All dials matched their briefs.
- **The overs are all Sonnet streams banded as small:** the 130–175k rows now read 221–229k (omail-cleanup, phtst-harness, spfav-schema), and redus-list's audit read 229k against 145–215k. **Nothing a real stream did fits under ~175k any more: treat 175k as the practical minimum** and band small jobs 175–230k.
- **The review band is right at 220–265k on Sonnet** (223k, 232k). **The three Opus 5.5 reviews at 180–240k read 176–195k**, well inside.
- **Opus 5.5 at low ran in or under on all nine readings.** It is a fair default for build streams; Sonnet stays the default for small and documentation work only if its band is raised as above.
- **The floor (`tokens − messages`) reads 108.9–113.2k** across all 25, the same as `819`'s 109.8–112.9k.

## Where things stand

- **Plan 41 is finished** (agreed 2027-01-02, *"Yes, this plan"*): batch 1 #3060, #3062, #3063; batch 2 #3064–#3066; batch 3 #3067–#3069; batch 4 reviews (#pgchk t23–t25) #3073–#3075. He asked the planner to start each batch; every start was accepted.
- **Page-review changes now have ONE standing item, #pgfx5** "Build the changes agreed in page reviews" (Lutan, 2027-01-02). Its `t999` keeps it open until every page is reviewed and every change built, so a round never finds it closed and starts another. The guide, template and `/plan-day` say so (#3076). **The next plan's build stream takes #pgfx5's open tasks except t999**; t4 (clinic visit counts in the database) needs a migration and is that batch's one.
- **The Placement and Medical timelines are both built** (#rtmln t3, t4). Left: t5 (hover summaries) and t6 (past hospital stays on production, which needs his yes to run).
- **#redus t2 is his:** nine questions in `docs/red-usage-review.md` (overdue, missing vaccinations, out of stock, over capacity, out-of-range blood results, required-field stars, deceased, cancel-style buttons, "Voided"). Put them to him one at a time.

## Production

- **Release 0.65.1 is live** on production, UAT and test (the release session, 2027-01-02). **0687–0689 are on production and UAT.**
- **#pimem t5 is proven and ticked:** all three Pi sites built from an emptied cache with no memory prefix typed. The handover step to type it by hand is retired.
- **#stkjb t8 is ticked:** production's :15 and :45 runs finish since 0.65.0.
- **Owed by the planner:** awdoc-speed's production read, to confirm 0689 turned two full scans of `attachments` into index scans (the query is in `docs/decisions/2027-01-02-awaiting-document-speed.md`).
- **Still Lutan's:** the production Worker deploy.

## Filed today with his yes

#pibmm (Pi build memory), later folded into #pimem as t5 by a groom. #pgfx5 with t1–t11 from the three reviews, then made standing with t999.

## Asked or offered, and not answered

**Stream findings not filed. Offer each one at a time, in plain words; file nothing without his yes:**
- **Check tools:** `check-phone-width.mjs` seeds its test clinic in a table that no longer exists, and its sample clinic visit under another shelter (both gave false 404s). `time-pages.mjs` cannot reach pages off the menu.
- **52 check scripts fail** after #3065 added the shelter, mostly because a role looked up by name now matches rows on two dev shelters. Three may be real app faults, not yet examined: `check-public-drive-file`, `check-resident-microchip` (a deceased animal's chip changed) and `check-medical-jobs-app` (a deceased animal's weight not refused). All listed in `docs/decisions/2027-01-02-harness-shelter-header.md`.
- **A link hidden too often:** on a clinic visit, "Log blood test" shows only to cards that can also edit the visit.
- **UAT's Release mail tile** probably reads red (from the code, not looked at).
- **Clinic visit and blood test pages wait 3–6 s for the server on test**; worth a production reading.
- Still from `819`: photo-approve (assigning needs its card, a migration), dclck (a deceased animal's archive PDF not refreshed), Chico's 17 photos, pgown's labels and row order, spfav's vet-clinic favourites and the `--force` flag, the Pi build's "whole project traced" warning, plus the older list there.
- **#pgown t6** and **#dclck t2** still wait on his answer.

## Owed by the planner

- **Re-band the skill's small rows** to 175–230k from these readings (review row stays 220–265k on Sonnet).
- **Clear the finished worktrees** (batch 1–4 of plan 41, pimem-proof, pgfix-standing, cut-release-0-65-1, vwait, vwait-schema, photo-once); each PR carries its usage comment except the unplanned and release ones.
- **Settle Dependabot #3041** (actions/setup-node 7.2.0: check the pinned hash).
- **Republish the backlog page** after the next sync, and **write `.plan-day.md`** for plan 42 (it still describes plan 40).
