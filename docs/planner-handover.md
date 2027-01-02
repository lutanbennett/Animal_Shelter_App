# Planner handover — edition `821`, 2027-01-02

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `820`.** Everything in `820` and earlier stands unless this edition says otherwise. The epic rule, the bring-forward exception, one migration per batch and gates-once are unchanged.

## Streams covered

Plan 42 batches 1–3: **9 planned streams**, #3078–#3086. Figures read 2027-01-02 from each PR's `stream-usage:` comment; all nine have one, none compacted, none rescoped, all finished. Not counted: this handover, the Backlog session's task join (main `0606fa4ec`), and plan 43's streams (#3087 phstd-access and #3088 btcrd-chip merged after the count reached nine; #3089 clfav-picker open). Those count towards edition `822`.

| Stream | PR | tokens | band (brief) | |
|---|---|---|---|---|
| phstd-standard | #3078 | 176,795 | 185-250k opus-5-5 | under |
| rtmln-hover | #3079 | 194,627 | 200-270k opus-5-5 | under |
| pgfx5-build | #3080 | 235,845 | 270-330k opus-5-5 | under |
| pgspd-tool | #3081 | 179,084 | 200-270k opus-5-5 | under |
| redus-colours | #3082 | 194,937 | 185-250k opus-5-5 | in |
| prlnk-origin | #3083 | 188,553 | 190-265k opus-5-5 | under |
| ntmch-list | #3084 | 214,704 | 175-230k sonnet-5-6 | in |
| pgown-menu | #3085 | 193,973 | 190-265k opus-5-5 | in |
| stkjb-monthly | #3086 | 269,867 | 170-230k opus-5-5 | **over** |

- **3 in, 5 under, 1 over.** All dials matched their briefs.
- **Opus 5.5 at low ran 177–236k on every stream but one**, whatever the row: a migration with ten UI changes (pgfx5) read 236k against 270–330k. **The rows above ~250k are too high for Opus at low.** Band ordinary Opus builds 175–240k, and a migration plus many UI changes no higher than 240–280k.
- **The one over is a briefing defect, not a band fault.** stkjb-monthly took three red CI rounds (~8 min each) learning that new service-role calls must be listed in `docs/hard-coded-security-registry.json`, then sat ~10 min on a green run until nudged, then ran its test deploy after the merge. Every later brief carries a "run the security check before your first push" block.
- **The floor (`tokens − messages`) reads 109.2–112.1k**, the same as `820`'s 108.9–113.2k.

## Where things stand

- **Plan 42 is finished** (batches 1–3; agreed 2027-01-02, "Yes, this plan"). **Batch 4 (page reviews) was SKIPPED for this round by Lutan** ("Let's skip batch 4 for this round"). The standing rule is unchanged: the next plan has a batch 4 unless he skips it again.
- **Plan 43 is agreed** ("Yes, this plan") and is **ten streams**: Lutan added **stream-flow** to batch 2 ("Add it to plan 43"). Batch 1 (clfav-picker, btcrd-chip, phstd-access) is running: #3087 and #3088 merged, #3089 open. **He said "setup and start batch 2 when batch 1 merges"**: phstd-checkonce (#phstd t9), prlnk-links (#prlnk t2), ntmch-place (the migration), stream-flow. Batch 3: aistu-foster (#aistu t8, the migration), y1dqu-console (#y1dqu t7), tslow-time (#tslow t1). All in `.plan-day.md`.
- **stream-flow** is the process stream, with no backlog item. It (1) makes the pre-push hook run the fast CI checks; (2) has a stream watch its own CI run with `gh run watch` as a background command, so completion wakes it; (3) moves test deploys before the PR, so the merge is the last step; (4) gives release notes one file per stream, collected at release. **Batch 3's briefs use the new finish once it merges.**
- **Plan 44 is an OUTCOME-LED PILOT on the Clinic and medical epic** (Lutan: *"I feel like I have driven us into task management as opposed to outcome focus"*, then *"use them for plan 44"*). Four outcomes, each with a "done when", are in `.plan-day.md` under "Plan 44". **By his choice they stay in the plan file, not the backlog, for the pilot.** Present plan 44's batches as "what will be true after"; briefs lead with the outcome and its proof; tasks are the route.
- **Backlog renumbered:** the Backlog session joined 70 small tasks with his yes (307 → 237 open). #pgchk is now t131 onward, four pages a task, **so batch 4's band and his time per review need re-sizing**. phstd t2+t7 = t9; aistu t6+t7 = t8; stkjb t13+t14 = t15. Old numbers are not reused.
- **#redus is closed**: his nine answers (amber Q1–4, red Q5–6, grey Q7 and Q9, Q8 split) were built in #3082.

## Production

- **Migrations 0690, 0691, 0692 and 0693 are on dev only.** All four must be applied to production before the next production deploy; the code reading them is on main.
- **Owed by the planner after the next release:** the production reading for #stkjb t7 (the first monthly full link check) and for #phstd t3 (the access-check timing); awdoc-speed's production read (carried from `820`); **#pgown t1** (the live Network-tab check that pages no longer fetch others; a stream cannot sign in to production).
- **Still Lutan's:** the production Worker deploy. **#rtmln t6 and #btchk t2** change live data and wait on his yes, in a chat, not a stream.
- **Test:** stkjb-monthly deployed the test Worker and the test Pi from `c44bd40a4`. The test run failed one shelter for a missing key, filed as stkjb.t15.

## Filed today with his yes

stkjb.t13/t14 (the test Pi's missing Google Drive key; the link check re-picking a refused shelter), now joined as **stkjb.t15**; t9 waits for it.

## Asked or offered, and not answered

Offer each singly, in plain words; file nothing without his yes:
- **A misspelt doctor's name quietly adds a second doctor to that clinic** (#3080, #pgfx5 t11; dev already has "Lutan" beside "Lutan Bennett"). He chose no change in the review; offer it as a finding.
- **The red-usage "suggested without a question" list** in `docs/red-usage-review.md` was never put to him (#3082 lists every item, including the "No round" and "No diet" tags).
- **#ntmch: build the place for unplaced documents** (`docs/design/unplaced-documents.md`), which plan 43's ntmch-place will do; and, when built, whether its card may also make bills (the stream recommends no).
- **Colours to look at** (#3082) and the **clinic and vet visit pages on a real phone and iPad** (#3080): both pending manual checks.
- Everything under "Asked or offered" in `820` still stands.

## Owed by the planner

- **Re-band the skill's table** from these readings (Opus at low, above) as well as `820`'s small rows.
- **Clear the finished worktrees**: plan 42's nine, plan 43 batch 1's once merged, and this handover's.
- **Session starts are refused while he works over Remote Control** ("a session in another folder … can't be started that way yet"). Set up, hand back, and start when he is at the desktop; it happened once today and was accepted minutes later.
- **Republish the backlog page** after the next sync.
