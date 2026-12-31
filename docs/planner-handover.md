# Planner handover — edition `818`, 2026-12-31

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `817`.** The epic rule, the bring-forward exception, one migration per batch and gates-once are unchanged. Everything in `817` and earlier stands unless this edition says otherwise.

## Streams covered

Plan 33 batch 4, plan 34 batches 1 to 3, plan 35 batches 1 to 3, plan 36 batches 1 and 2: **27 planned streams**. Every figure was read on 2026-12-31 from the PR's `stream-usage:` comment (for prsfb-check, the later of its two PRs, #2983). All ran on `claude-sonnet-5-6` at `low`. Plan 36 batch 3 (lngav-split, crshd-errors, y1dqu-queue) is running and counts towards `819`.

| Stream | PR | tokens | band (brief) | |
|---|---|---|---|---|
| mrhub-shape | #2967 | 188,408 | 200-260k | under |
| anhdr-header | #2968 | 227,053 | 200-260k | rescoped |
| onelk-tiles | #2969 | 230,661 | 200-260k | in |
| anhdr-phone | #2970 | 175,182 | 180-230k | under |
| prsfb-rows | #2971 | 204,106 | 220-300k | under |
| mrhub-medfood | #2972 | 319,928 | 260-330k | in |
| onebx-cards | #2973 | 222,429 | 180-230k | in |
| mrhub-medset | #2974 | 252,905 | 220-290k | in |
| mrhub-facility | #2975 | 278,589 | 260-330k | in |
| onelk-reports | #2976, #2978 | 250,179 | 190-265k | in |
| mrhub-supplier | #2977 | 284,976 | 220-290k | in |
| onebx-lists | #2979 | 280,582 | 340-460k | under |
| mrhub-stock | #2980 | 250,264 | 260-330k | under |
| prsfb-check | #2981, #2983 | 260,060 | 250-320k | in |
| onebx-records | #2982 | 282,832 | 220-290k | in |
| dhlth-figures | #2984, #2986 | 259,420 | 270-330k | under |
| updct-clip | #2985 | 285,870 | 200-270k | **over** |
| pgown-tabs | #2987 | 253,098 | 180-240k | **over** |
| pgown-animal | #2988 | 231,434 | 220-290k | in |
| ostry-media | #2989 | 299,103 | 270-330k | in |
| onebx-follow | #2990 | 252,512 | 220-290k | in |
| svwrd-card | #2991 | 222,000 | 190-265k | in |
| cbcch-fill | #2992 | 132,421 | 250-320k | compacted |
| updct-words | #2993 | 275,957 | 220-290k | in |
| gotxt-check | #2994 | 209,016 | 145-215k | in |
| drtre-scripts | #2995 | 256,443 | 190-265k | in |
| pgown-rest | #2996 | 245,101 | 190-260k | in |

- **17 in, 6 under, 2 over; 2 are not band readings** (anhdr-header rescoped; cbcch-fill compacted, so its figure is a remainder).
- **The two over were both priced small and touched a component every caller shares:** updct-clip (286k vs 200–270k) and pgown-tabs (253k vs 180–240k). Band such a change as "medium", not a quick win.
- **Under-runs cluster where a band priced discovery the brief had already done** (onebx-lists 281k vs 340–460k; mrhub-stock, dhlth-figures). Where the brief hands over the shape, start at the ordinary row.
- **The floor (`tokens − messages`) reads 109.9–112.2k** across the 25 readable, against 110.1–111.7k in `817`.

## Where things stand

- **Plan 36** (agreed 2026-12-31, *"Yes, these nine"*). Batches 1 and 2 merged (#2991–#2996). **Batch 3 is running**, started by the planner at his word: lngav-split (port 3001; #lngav t4; **the batch's migration slot**, may need one), crshd-errors (3002; #crshd t6, CR-07, the 194 raw database error messages), y1dqu-queue (3003; #y1dqu t5). Plan 35 merged in full (#2980–#2990).
- **PAGE REVIEWS ARE STILL ON HOLD** (`817`). The next plan carries no #pgchk batch.
- Mode: **he starts each batch**, and asks the planner to start the sessions. **A start is refused while he is on Remote Control, and on any turn an automated event began** (a background command finishing): set up, hand back the list, and start them on his next "start the streams".

## Done for him by the planner this stretch (production)

- **#cbcch t6:** past blood count values saved on production after he checked every test on a one-per-screen page (`.local/cbc-backfill/production/`): **1,180 values on 50 tests**, 315 typed and 865 read from reports; 2 unreadable lines left blank; **5 CBC tests not in the plan still have no values**. Ticked on the backlog branch.
- **Three blood tests moved to the right animal**, at his word: 10 Dec 2025 blood count from Chao Guay (1) to Tukata (onto Tukata's own visit); 11 Dec 2025 pancreatitis test to ZuZi (Sushi Suzi); 28 Jul 2026 blood count from Panda (Ed) to Dang 1. Tukata's two 10 Dec tests were then merged into one, keeping both report files, and the Drive files were moved into the right residents' folders. Receipts: `.local/production-blood-test-moves-2026-12-31-receipt.json`, `.local/production-tukata-blood-test-merge-2026-12-31-receipt.json`.
- **No script moves a blood test between residents**; it was done with hand-written SQL and a receipt. If it recurs, it is worth a script (offer it; do not file without his yes).

## Production

- **0670–0675 are pending on production** (read with `apply-migrations.mjs --status --env production` on 2026-12-31). Each must reach production before its code. **0674 sets existing origin media back to waiting**, so someone approves them after the release.
- **Owed by the planner after the next release:** unchanged from `817`, **plus #pgown t1's last step:** on the live site, signed in, filter the Network tab on `_rsc`, open Home, Bills and Operations and wait 5 s on each; no other page should be fetched. pgown t1 stays open until then.
- **Still Lutan's:** the production Worker deploy.

## Asked or offered, and not answered

- **Findings from streams, not filed. Offer each one at a time; file nothing without his yes.** Everything in `817` stands. New:
  - The Health schedule shows no vaccinations without the vaccination types card (a database change).
  - Adoption enquiries are not stored, so the status page cannot count them; "people using the app" counts only people who changed something (#2986). The #dhlth title is stale.
  - `scripts/check-photo-approval.mjs` fails on its own test insert.
  - The adopted-journey page lacks the origin story and media (#2989).
  - "Vet visits" and "a bill from the vet" offer to book a visit instead of opening the page; same-named pages come up as a choice for Admin; one Thai sentence matches nothing (#2994, `docs/decisions/2026-12-31-gotxt-sentence-score.md`).
  - The recurring-jobs badge reads up to two years of rows on every page with the menu; Admin Home loads the assistant's lists and about 24 setup queries per visit (#2996, `docs/decisions/2026-12-31-pgown-rest-of-the-pages.md`).
  - The Share explorer views card does not admit a login holding only it to the explorer page (#2991).
  - Add a file's visit list shows raw timestamps; a failed bill save says it "was not filed on the visit" (#2993).
  - `check-shelter-settings` flags `src/lib/storage/recount.ts:62` as a new reader of the old Drive setting; the closed #drtre text still mentions a Projects walk with no task (#2995).
  - Thai and Lao wording from #2991 and #2993 is unread by a native speaker.
- **Unanswered from him:** whether to drop the local gate re-run after a merge-only sync; almut's question on which emails the alert switch stops (`817`).

## Owed by the planner

- **`/clean-streams`:** every merged stream folder since `817` (all 27 above have their `stream-usage:` comment, so nothing is lost by clearing).
- **Republish the backlog page**: owed since `815`.
- **Re-band** the skill's table from these 27 and `817`'s 25.
- **Rewrite `.plan-day.md`** to mark plan 36 batches 1 and 2 merged and batch 3 running.
