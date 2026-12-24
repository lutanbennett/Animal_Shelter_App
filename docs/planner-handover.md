# Planner handover — edition `809`, 2026-12-24

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `808`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `804` back to `792` for them (`git show <commit>:docs/planner-handover.md`). Everything in `808`, `807` and `806` stands unless this edition says otherwise.

**Written on time:** the thirteenth plan's nine streams are the nine that trigger it. Lutan asked for it as the last one merged.

---

## Where things stand

- **The thirteenth plan (2026-12-24) is FINISHED:** nine streams in three batches, all merged (#2716-#2726, less the unplanned #2719, #2722). Epic worked: **Bills and expenses: the structure**, then Clinic, then Shelters. Mode: **he starts each batch** ("start the streams"); the planner set up each next batch as the previous merged, and started the sessions on his word. Every start was accepted.
- **`.plan-day.md` was NOT rewritten this plan** (the planner went straight from setup to setup). It still describes the eleventh plan: **overwrite it at the next `/plan-day`; do not resume from it.**
- **The report explorer is three of five tasks done:** schema `0618` (#2718), page `/management/explorer` (#2723), cross-filter and records drawer (#2726). Left: t4 (saved views plus the shelter-wide card, one stream carrying its migration, because a card cannot be split) and t5 (more subjects).
- **#bagcs:** t2 (#2717, the assistant answers average pack cost) and t3 (#2721, a typed bill offers its quantity) done. t4 (scan boxes) waits on the app reading scans.
- **uat-bills-rehearsal** (still HELD) added procedure loading (#2715) and the procedure-on-or-before-death migration (#2719, `0619`), reloaded UAT (878 bills, 128 held back), and is **waiting for Lutan to say the next production release is done**, then dry-runs production and waits for his go before writing.
- **Both Bills epics remain blocked** as in `807`/`808`.

## Streams covered (merged, planned, since `808`): nine

- **Batch 1:** expac-real-year (#2716), bagcs-cost-question (#2717), xprpt-schema (#2718, `0618`).
- **Batch 2:** imone-one-off-vaccines (#2720, `0620`), bagcs-typed-quantity (#2721), xprpt-page (#2723).
- **Batch 3:** uatch-schema (#2724, `0621`), regst-money (#2725), xprpt-drill (#2726).
- **Not counted (unplanned, uat-bills-rehearsal):** #2714, #2715, #2719 (`0619`), #2722.

## Usage, read 2026-12-24 from each PR's `stream-usage:` comment (all Sonnet 5.5, low: dials match every band)

| stream | tokens | band | reading |
|---|---|---|---|
| expac-real-year | 182k | 145-175k | over (built a 1,000-bill dev fixture: an instrument the band did not price) |
| bagcs-cost-question | 249k | 180-240k | just over |
| xprpt-schema | 191k | 190-265k | inside, at the bottom |
| imone-one-off-vaccines | 174k | 160-200k | **not a reading: `rescoped=yes`** (the 0619 clash renumbered it) |
| bagcs-typed-quantity | 205k | 170-230k | inside |
| xprpt-page | 232k | 200-270k | inside |
| uatch-schema | 169k | 140-155k | over (two CI-only checks needed registry and catalogue entries) |
| regst-money | 182k | 170-230k | inside |
| xprpt-drill | 190k | 200-270k | under |

- **Floor (`tokens − messages`): 110.7-114.3k** across the nine, against 110.7-112.3k in `808`. 110.7k twice and 111.6k twice; 114.3k (xprpt-drill) and 113.2k (imone) are new highs. Recorded, no cause offered.
- **`808`'s "band one step cheaper" held:** five inside, one under, three over, each over with a named cause. **A schema half that writes the app half a specification discounted it again** (xprpt-page and xprpt-drill both at or under). **A new table or function now meets two CI-only checks** (`hard-coded-security` registry, `tenancy-catalogue`); price a schema PR at the top of "single file", not the bottom.
- **No stream was interrupted.** Nudges: one, xprpt-drill ended a turn waiting on CI.

## What went wrong, and the rule it touches

- **Two PRs took `0619`, both applied to dev:** the rehearsal session's #2719 (unplanned) and imone's #2720 (planned, holding the batch's slot). The planner settled it: the green one (#2719) first, imone renumbered to `0620` (it `--forget`-ed the 0619 row and re-applied an idempotent drop, not a row rename as asked; same result). **An unplanned session can take the slot at any time:** the uatch brief told its stream to check open PRs before applying to dev, and that held. Worth one line in `brief-blocks.md` at the next edit of the skill.
- **`worktree.mjs streams` printed MORE THAN ONE MIGRATION at every setup**, each time from a merged leftover whose brief still carries one. Not a real breach; `/clean-streams` clears it.

## Due at the next release

- **Migrations to production: `0599` to `0621`.** `808`'s order stands for `0599`-`0617`. Add: `0618` (report explorer functions and `saved_dashboard_views`, read by `/management/explorer`), `0619` (procedure on or before death), `0620` (one-off vaccines), `0621` (clear UAT refresh history; no reader yet). All before the Worker deploy.
- **UAT needs `0617`-`0621`.**
- Recharts 3.8.1 is a new production dependency (#2723); the release's audit step reads it.

## Asked or offered, and not answered

- Everything under `805`-`808` still stands.
- **Lutan's looks, from today's test plans:** Expenses on a phone (#expac t6); the explorer's charts, line points, donut slices and the empty-range sentence (#2723, #2726).

## Found, worth knowing (not filed: offer each to him first, as `CLAUDE.md` 2026-12-21 requires)

- **Expenses may under-report:** the explorer totals 899,660.16 over 1,067 lines where the Expenses page shows ฿860,628 on dev. Suspected cause: the page reads through the API's 1,000-row cap. Unproven; the first finding worth offering.
- **From #2717:** the cost answer needs `reports.expenses` plus `bills.all` plus a stock card, because those tables are read directly; a SQL function asking `reports.expenses` alone would make the expenses card enough (needs a migration). Also: the before-discount price, a whole-bill discount spread over goods lines, mixed lines like "cat/dog food".
- **From #2721:** goods both delivered on Deliveries and accepted on the bill count twice; a validation failure after the receipt is made leaves an orphan delivery.
- **From #2720:** `VaccineStockSection.tsx` filters out null-interval types, so one-off vaccines are missing from vaccine stock.
- **From #2725:** the Australia browser pass is new task #regst t12 (needs a shelter whose region may be set); t10 is now only the `save_bill()` migration. **Its PR said uatch held that slot; uatch was a different story.**
- **From #2718:** a fuller seeded proof of the expense and clinic-visit paths (the harness seeded residents only).
- **From #2723:** the explorer tile now shows on the home of any login holding the resident-read card (`check-home-screens.mjs` updated); no manual topic yet.
- **The nightly `tenancy-shared-tables` run is red since 2026-12-23** (preflight, #shrec). Not looked at this plan.
- **Dev data left:** `expac-real-year-fixture` bills (1,000), bagcs disposable receipts.

## Filed this round

- By streams, inside their own PRs: #regst t12, #xprpt t1-t3 ticked, #bagcs t2-t3 ticked, #imone closed, #uatch t1 ticked, #expac t9 ticked. By the rehearsal session with his yes: #blimp t66 (parked).

## Owed by the planner

- **Everything under `806`-`808`'s "Owed" stands** (the project-dates backfill on production, #rsslo t1's production reading, `/clean-streams`, the `cpdup` name entry).
- **`/clean-streams` now covers the eleventh, twelfth and thirteenth plans' worktrees**, all merged and each carrying its usage comment. Leave `uat-bills-rehearsal` (held) and `visit-docs-loader`.
- **The counter for the next edition starts at 0.**
