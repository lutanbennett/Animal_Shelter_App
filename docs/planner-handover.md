# Planner handover — edition `819`, 2027-01-01

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `818`.** The epic rule, the bring-forward exception, one migration per batch and gates-once are unchanged. Everything in `818` and earlier stands unless this edition says otherwise.

## Streams covered

Plan 36 batch 3, plans 37 and 38 in full, plan 39 batches 1 to 4 except jyorg-story: **39 planned streams**. Every figure was read on 2027-01-01 from the PR's `stream-usage:` comment. All ran on `claude-sonnet-5-6` at `low` except pgchk-collect (Opus 5.6, effort unmeasured). jyorg-story (#3034) is open and unfinished and counts towards `820`.

| Stream | PR | tokens | band (brief) | |
|---|---|---|---|---|
| y1dqu-queue | #2998 | 239,839 | 220-290k | in |
| lngav-split | #2999 | 248,704 | 220-290k | in |
| crshd-errors | #3000 | 327,652 | 230-300k | **over** |
| hsvax-schedule | #3003 | 184,536 | 150-190k | in |
| cbcch-chem | #3004 | 264,221 | 220-290k | in |
| pgown-stock | #3005 | 266,782 | 190-260k | **over** |
| pgchk-collect | #3006 | 233,621 | unmeasured | compacted |
| stgor-sweep | #3007 | 217,694 | 190-250k | in |
| xpshr-route | #3008 | 200,686 | 180-230k | in |
| pgown-menu | #3009 | 245,290 | 200-270k | in |
| stkjb-ledger | #3010 | 232,504 | 220-290k | in |
| updct-dates | #3011 | 221,031 | 180-230k | in |
| omail-resend | #3012 | 332,532 | 260-330k | rescoped |
| pgchk-residents | #3013 | 223,672 | 170-230k | in |
| pgchk-updates | #3014 | 251,285 | 170-230k | **over** |
| pgchk-newfiles | #3015 | 234,817 | 170-230k | **over** |
| dclck-list | #3016 | 241,095 | 145-215k | **over** |
| diets-rounding | #3017 | 232,854 | 180-240k | in |
| pgfix-build | #3018 | 347,385 | 340-460k | in |
| pgown-words | #3019 | 239,223 | 200-270k | in |
| photo-place-type | #3020 | 261,666 | 230-290k | in |
| updct-saves | #3021 | 224,507 | 180-240k | in |
| assistant-words | #3022 | 199,440 | 180-230k | in |
| btchk-warn | #3023 | 252,574 | 150-200k | **over** |
| pjvid-videos | #3024 | 131,676 | 270-330k | compacted |
| pgchk-dietedit | #3025 | 261,988 | 170-230k | **over** |
| pgchk-bloodvisits | #3026 | 252,985 | 170-230k | **over** |
| pgchk-deceased | #3027 | 243,877 | 170-230k | **over** |
| nobil-search | #3028 | 198,625 | 145-215k | in |
| btchk-files | #3029 | 314,971 | 145-215k | rescoped |
| pgfx2-build | #3030 | 326,126 | 340-460k | compacted |
| dclck-photos | #3031 | 203,484 | 190-265k | in |
| slwpg-speed | #3032 | 249,031 | 170-290k | in |
| photos-unnamed | #3033 | 302,034 | 200-270k | **over** |
| stkjb-links | #3035 | 302,111 | 270-330k | in |
| run-limit | #3036 | 324,435 | 185-250k | **over** |
| pgchk-housing | #3037 | 225,243 | 170-230k | in |
| pgchk-movephotos | #3038 | 233,294 | 170-230k | **over** |
| pgchk-hospital | #3039 | 242,448 | 170-230k | **over** |

- **21 in, 13 over, none under; 5 are not band readings** (compacted: pgchk-collect, pjvid-videos, pgfx2-build; rescoped: omail-resend, btchk-files).
- **Seven of the thirteen overs are page reviews at 170–230k**, reading 234–262k. The review band is too low: **re-band a two-page review with Lutan at 220–265k**.
- **The other overs were briefs that under-priced discovery:** dclck-list (241k vs 145–215k, an audit that had to read every lock), btchk-warn (253k vs 150–200k), photos-unnamed (302k vs 200–270k, worked round a migration it was not allowed), run-limit (324k vs 185–250k, a test-site proof with deploys), crshd-errors and pgown-stock.
- **The floor (`tokens − messages`) reads 109.8–112.9k** across the 34 readable, against 109.9–112.2k in `818`.

## Where things stand

- **Plan 39 is finished** (agreed 2027-01-01, *"Yes, these twelve"*): batch 1 #3028–#3030, batch 2 #3031–#3033, batch 3 #3035–#3036, batch 4 (page reviews #pgchk t17–t19) #3037–#3039.
- **Carried to the next plan's batch 1, at his word:** **jyorg-story**, PR #3034 open and unfinished on `claude/jyorg-story` (worktree kept). It needs the batch's migration: widen the public origin views (0659, 0674) to include adopted animals, approved only, deceased still out. Recorded in `.plan-day.md`.
- **Page reviews are back as batch 4** (three ordinary batches, then three #pgchk tasks together, with him). `#pgfix` and `#pgfx2` are built and closed; the plan 39 reviews filed their agreed changes on a **new item `#pgfx3`**, which goes into the next plan as one stream.
- Mode: **he starts each batch and asks the planner to start the sessions.** Setting up in the foreground and starting in the same turn worked all day (memory `start-streams-in-his-turn.md`).

## Production

- **0677–0683 are pending on production** (`apply-migrations.mjs --status --env production`, 2027-01-01). Each must reach production before its code: 0681 (visit document kinds) before #3030's screens; **0682 reopens photos on deceased animals**, after which Chico's 17 Foster photos can be approved (#dclck t3); 0683 (Drive change tokens) before #3035's Worker change.
- **Owed by the planner after the next release:** unchanged from `818`, plus **read production's :15 and :45 writer runs** (#stkjb t8 stays open until they record finishing; next suspect is Cloudflare's 10 ms limit) and pgown t1's network check.
- **Still Lutan's:** the production Worker deploy.

## Filed today with his yes

#awdoc (Awaiting a document's slow query), pgown t9 (Translations reads only what it shows), dclck t5 (photo approval refreshes a deceased animal's archive), #asapr (Assign and approve leaves the photo waiting), stkjb t12 (test's nightly recount fails), #nf404 (not-found errors on clinic visits and Drive links), #tslow (the test site sometimes many times slower). His answers recorded: nobil t3 (the 19,552 slip: *"not sure"*; question added to the Director's list, nobil t9); btchk t3 (the two 2024 blood tests stay without a file).

## Asked or offered, and not answered

- **btchk t3:** whether to ask the clinic for the July 2026 test's report.
- **#pgown t6** (extend word-splitting to the 29 public pages, stop at /adopt, or include staff pages) and **#dclck t2** (which of the 16 refusals on a deceased animal stay).
- **About 14 older stream findings, not filed. Offer each one at a time; file nothing without his yes:** the `white_cells` label and "White cells (total)" shown twice; the failing dev check scripts (`check-photo-approval.mjs` among them); an upload "Not authorized"; the Cloudflare 429 on dev sign-in; no animal check when attaching to an existing blood test; "(archived contact)" for "Sent by"; the menu queries running three times; the chemistry backfill on production; two CBC tests with no values; Bills query counts; the build trace including private files; dev leftovers; iPad button sizes not measured by touch. Everything in `818`'s list still stands, less what was filed since.
- **#stkjb t10** expected its record of deleted files in 0683; it was not in the brief and still needs its own migration.

## Owed by the planner

- **Measure** these 39 once more when re-banding, and **re-band** the skill's review row from them.
- **Republish the backlog page** after the next sync.
- **Write `.plan-day.md`** for the next plan (it holds only the jyorg carry-over).
