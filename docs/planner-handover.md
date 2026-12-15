# Planner handover — edition `796`, 2026-12-15

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `795`.** The epic rule and the bring-forward exception are unchanged; read `793` and `792` for them.

---

## Where things stand

- **Releases `0.57.1` and `0.57.2` are cut and recorded** (#2387–#2389, #2393–#2394); the release handover names `0.57.2`. **Migrations `0538`–`0542` landed on `main` after them** (0542 if `payment-slip` merges): run `node scripts/apply-migrations.mjs --status --env production` before saying what production has. This edition did not read it.
- **UAT refresh from production (`#uatrf`) is built and live on production**, brought forward by Lutan on 2026-12-14. Design: a production-console button, production holds the UAT write key, the 15-minute cron copies table by table, emails and phones scrubbed on the way in, refuses on a missed scrub (`docs/decisions/2026-12-14-uat-refresh-schema.md`). Schema `0538` (#2375), app (#2381); unplanned fixes wired the cron and the secret (#2386, #2390) and paired constraints (#2398, t13). **t8 (key + deploy) is done. Open:** t12, **his press** of Refresh UAT; t10/t3, read the first real run; t14, UAT's `SHELTER_ID` goes stale after a refresh; t4 Drive ids; t6 runbook; t9 PC script for fast retries (his use case: the PC script for repeated test reruns, the button for a routine Sunday refresh). **The UAT bills reload (`blimp.t35`) waits on the first good refresh.**
- **Bills (`#bdsln`, `#bphfl`, `#blimp`, `#sfilt`):** today's streams renamed the stale menu labels and explained parent kinds (#2399); made the splitter's counts tie out and split mixed-total lists (#2396); guarded against receipt deletion (#2397); filtered suppliers by kind (#2402); let a visit-only login open the invoice pages of bills naming the visit, never the figures (#2401, **Lutan's answer 2026-12-15: "pages, not figures"**); and began stock deliveries from the upload (#2400). Yesterday: description splitter (#2368), undated rows (#2370), fix tally for the categorisers (#2374), converter rules (#2378), expense report fast plus visit-invoice fall-through (#2379, `0539`), vet "Add a bill" opens Bills (#2385).
- **Security:** Add person attaches an existing login, and the retired-role lookup is scoped to the shelter (#2371: `#acreq` t3, `#rmxrl` t1). Granting Admin opens the 2-step window (#2376) and it now stays open until used, no date (#2384, `#grwin` t1–t4). Suppliers' policies moved off the contacts card (#2369, `0537`).
- **Batch 3 is in flight, set up 2026-12-15:** `payment-slip` (`#bphfl` t5, migration `0542`), `email-to-app-check` (`#vmail` t1, read-only), `bloodwork-visit-check` (`#obvst` t1, read-only). **They count toward the next edition.** He opens each batch himself; he did not say "run the day".

## Streams covered (merged, planned, since `795`)

bills-splitter, suppliers-card-policies (#2368–#2369); bills-no-date, add-person-existing-login (#2370–#2371); uat-refresh-schema, grant-opens-window, bills-fix-tally (#2374–#2376); uat-refresh-app, expense-report-fix, bills-converter-rules (#2378, #2379, #2381); vet-bill-path, grant-window-until-used (#2384–#2385); bills-menu-labels, receipt-void-rules, bills-splitter-fixes (#2396, #2397, #2399); supplier-kind-filter, visit-invoice-view, upload-stock-deliveries (#2400–#2402).

**Eighteen streams, every usage figure read. None is owed.** The counter restarts at **0**. Unplanned PRs in the same span (#2373, #2377, #2380, #2382–#2383, #2386, #2390–#2391, #2395, #2398, #2403) do not count.

## Measured

**Floor (`tokens − messages`): 105.1k to 110.6k** across seventeen (bills-no-date compacted, excluded). Higher at the top than `795`'s 104.8–106.2k; two readings (110.6, 109.7) carry it. Re-measure; do not carry forward.

**The first ten streams ran on Opus 5.5 / medium against bands written for Sonnet 5.5 / low. Band does not apply to any of them, in either direction**, and they are kept out of every revision. For the record only: 207k–396k, uat-refresh-app the largest.

**Eight band readings at Sonnet 5.5 / low** (none compacted or rescoped):

| In band | Over | Under |
|---|---|---|
| bills-menu-labels 155 (143-170), bills-splitter-fixes 166 (146-175), supplier-kind-filter 157 (150-185), upload-stock-deliveries 219 (200-260) | vet-bill-path 245 (160-200), grant-window-until-used 258 (165-205) | receipt-void-rules 166 (170-215), visit-invoice-view 191 (200-260) |

**Both overruns were small surfaces with a driven proof**, banded on the "routing / cause handed over" rows plus ~30k. They read like the `795` quick-win finding (175–225k held; 143–175k ran over). **Proposal, not applied:** a change plus a driven browser proof bands at 200–260k, not 160–205k. **The permissions schema change (visit-invoice-view) came in under** its 200–260k row; one reading, no change.

## Owed by the planner

- **`#rmxrl` t2:** count shared role keys across shelters on production (allow-listed read).
- **`#bdsln` t11:** the old-bill-table count on production before step 9's drop; a stream cannot read production.
- **A guided session with Lutan** for the answers that are his: `#orgcl` t2 (clinic pairing, he wants to see the data), `#blimp` t44/t45 (the description rule's scope, the dead map row), `#00e3u` t2, `#stexp` t1.
- Clear the finished worktrees (batches 1 and 2 of today, and yesterday's leftovers) once their sessions are closed; republish the backlog page after this merges.
