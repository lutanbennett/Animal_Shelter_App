# Planner handover — edition `817`, 2026-12-30

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `816`.** The epic rule, the bring-forward exception, one migration per batch and gates-once are unchanged. Everything in `816` and earlier stands unless this edition says otherwise.

## Streams covered

Plan 31 batches 3 and 4, plan 32 batches 1 to 4, plan 33 batches 1 to 3: **25 planned streams**, well past nine (this edition was overdue). Every figure was read on 2026-12-30 from the PR's `stream-usage:` comment. All ran on `claude-sonnet-5-6` at `low`; none compacted. Plan 33 batch 4 (mrhub-shape, anhdr-header, onelk-tiles) is running and counts towards `818`.

| Stream | PR | tokens | band (brief) | |
|---|---|---|---|---|
| pjmon-month | #2933 | 298,366 | 230-300k | in |
| lngav-buttons | #2934 | 247,393 | 200-260k | in |
| pgchk-t7 | #2935 | 247,007 | 260-330k | under |
| pgchk-ui2 | #2936 | 285,655 | 260-330k | in |
| pgchk-t6 | #2938 | 275,891 | 260-330k | in |
| phorg-picker | #2941 | 239,028 | 200-260k | in |
| pvfnc-funcs | #2942 | 220,701 | 200-260k | in |
| stkjb-parts | #2940, #2943 | 239,463 | 220-300k | in |
| almut-switch | #2944, #2946 | 266,601 | 220-300k | in |
| onebx-sentence | #2945 | 236,585 | 200-260k | in |
| ldres-script | #2947 | 193,729 | 200-260k | under |
| undef-rule | #2948 | 204,587 | 180-230k | in |
| y1dqu-schema | #2949 | 248,537 | 220-300k | in |
| pgchk-t9 | #2953 | 249,537 | 260-330k | under |
| pgchk-t8 | #2954 | 232,620 | 260-330k | under |
| pgchk-t10 | #2956 | 261,044 | 260-330k | in |
| onelk-links | #2957 | 225,160 | 200-260k | in |
| thscr-header | #2958 | 188,814 | 180-230k | in |
| onebx-layout | #2959 | 258,079 | 220-300k | in |
| fchat-sentence | #2960 | 289,547 | 200-260k | **over** |
| prsfb-spinner | #2961 | 224,097 | 220-300k | in |
| shstat-console | #2962 | 308,936 | 260-330k | in |
| rjerl-early | #2963 | 215,949 | 220-300k | under |
| onebx-residents | #2964 | 240,911 | 200-260k | in |
| mrhub-status | #2965 | 251,824 | 200-260k | in |

- **19 in, 5 under, 1 over.** The one over, fchat-sentence (290k against 200–260k), added Lao and changed what "last month" means on All bills as well: scope, not briefing.
- **Page checks with Lutan came in under their 260–330k band four times out of six** (232–262k for t7, t8, t9, t10). **Lower that row to 230–300k.**
- **The floor (`tokens − messages`) reads 110.1–111.7k** across the 25, against 110.8–115.3k in `816`.
- onebx-layout was rescoped; its figure is not a band reading.
- **Not planned, so not counted:** origins-icon, photo-list-speed, menu-tile-size and profile-photo-popup (built in the Backlog session on opus-5-6/medium), and the release's own PRs.

## Where things stand

- **Plan 33** (agreed 2026-12-30; **brought forward by Lutan**: *"for the next plan day can we add in the additional hubs for subjects work and any UI based work that is queued up"*). Batches 1 to 3 merged (#2957–#2965). **Batch 4 is running:** mrhub-shape (port 3009; draws the medicines-and-food and facility set-up hubs **with Lutan in the session**, builds nothing), anhdr-header (3010; #anhdr t1+t2), onelk-tiles (3011; #onelk t2). No migrations.
- **PAGE REVIEWS ARE ON HOLD** (Lutan, 2026-12-30): *"lets hold off on the page review this round as I'd like to clear the backlog UI items first so we are looking at the latest iteration when reviewing the pages"*. pgchk t12 and t13 wait. **The next plan's fourth batch is not page checks until the queued UI items are cleared.** He kept the hub drawing in batch 4.
- **Queued UI work, next in line:** #prsfb t2 (feedback on table rows, map areas, drop-downs), #onebx t13 (playing cards in the Residents Actions bar), #anhdr t3 (phone photo, show him first), #onelk t3 (Animal reports into What is waiting; **migration**), #mrhub t2/t3 once t1 is agreed.
- Mode: **he starts each batch**, and asked the planner to start the sessions for every batch today.

## Filed with his yes this stretch

- **#svwrd** (Security): any signed-in login, even one with no card, can read a shelter's shared saved report views (`0618` select policy; `0622` carded the rest). Needs a migration.
- **#thscr** (Public website): Thai header overflow at 1024 wide. Fixed by #2958.
- **#rjerl** (Codebase): mark a recurring job Done early. Done by #2963 (0670).
- **#slwpg** (Speed): All bills and Awaiting a document took about 8 s to open on test, Translations 3–4 s. Measure first.

## Production

- **0663–0670 are merged since the 0.63.1 release.** 0670 (#2963) must reach production before its code; the stream said so.
- **Owed by the planner after the next release:** #almut t2 (turn off the alert switch for the shelter Gmail, send a test alert); read stkjb's first Drive link result; fix the Panda .mp4 `media_kind`; #9b0vq t4; #phorg t7's production read.
- **Unanswered from almut (#2946):** which emails the switch stops. Built as "stop the system-broken ones"; the planner recommends keeping it.
- **Still Lutan's:** the production Worker deploy.

## Asked or offered, and not answered

- **Findings from streams, not filed. Offer each one at a time; file nothing without his yes.** Everything in `816` stands. New:
  - A zone only matches by its full name on Files (#2960); #2964 fixed partial names on Residents and Files.
  - "photos", "documents", "videos" don't narrow Files by type; species ("dogs") isn't a filter anywhere (#2960, #2964).
  - "last month" isn't understood on Residents (#2964).
  - Presses with no feedback yet (#2961): code-driven moves, table rows, drop-downs, filter buttons, plain links. Belongs under #prsfb t2.
  - Dev sign-ins bounced to login after ~10 s, also on an unchanged page (#2960, #2962); cause unknown.
  - Save allocation on the console showed nothing and didn't save in an automated browser (#2962).
  - The Windows exit code 127 in load-residents refusals; `check-donation-receipts-schema` fails 3 of 69 checks (receipt_issuer 42501 for TH/US/FR); 369 translations rows with no shelter on dev.
  - "bills over 1,000 from last month" is settled by #2960: last month now means the previous calendar month only.

## Owed by the planner

- **`/clean-streams`:** every merged stream's folder since `816` (check each `stream-usage:` comment first; all 25 above have one).
- **Republish the backlog page**: owed since `815`.
- **Re-band on sonnet-5-6** in the skill's table, from these 25 and `816`'s.
- **Rewrite `.plan-day.md`** for plan 33 (it holds notes appended, not a rewrite).
