# Planner handover — edition `815`, 2026-12-29

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `814`.** The epic rule, the bring-forward exception, the one-migration-per-batch rule and gates-once are unchanged. Everything in `814` and earlier stands unless this edition says otherwise.

## Streams covered

This edition is overdue. It covers plan 27 batch 3, plan 28, plan 29, the overnight receipt test, and plan 30 batches 1 and 2. Every figure below was read on 2026-12-29 from the PR's `stream-usage:` comment.

| Stream | PR | tokens | band (brief) |
|---|---|---|---|
| rcsim-test | #2879 | 332,555 (compacted, rescoped: not a reading) | 250–320k |
| mtred-month | #2880 | 253,748 | 170–290k |
| phfst-cache | #2881 | 242,167 | 200–270k |
| vtmod-multi | #2882 | 217,810 | 190–265k |
| shrnk-photos | #2883 | 246,441 | 200–270k |
| blrow-list | #2884 | 228,504 | 170–290k |
| wsadd-restore | #2885, #2886, #2890 | 257,297 (rescoped) | 200–270k |
| wlcme-video | #2888 | 268,055 | 250–320k |
| vtmod-card | #2889 | 329,144 (over) | 230–285k |
| navtd-menu | #2891 | 221,274 (over) | 146–175k |
| stpie-count | #2892 | 268,582 | 200–270k |
| stkjb-queue | #2893 | 237,236 | 230–290k |
| vtmod-screen | #2894 | 293,320 | 250–330k |
| rsrcp-readme | #2895 | 262,108 (over) | 180–250k |
| onebx-search | #2896 | 189,783 (over) | 146–175k |
| cfbil-forecast | #2897 | 314,316 (over) | 230–300k |
| pgchk-setup | #2898, #2902 | 261,400 and 350,752 (rescoped: he asked for the seven changes) | 170–230k |
| wlcme-panel | #2899 | 255,748 (over) | 146–175k |
| unqsh-schema | #2900 | 188,769 (under) | 190–265k |
| sblog-keycopy | #2901 | 202,783 (over) | 146–175k |
| evpst-past | #2903 | 211,251 (over) | 146–175k |
| pgchk-access | #2904 | 243,212 (over) | 146–175k |
| rcsim-model | #2905 (+ #2906, no comment) | 213,459 (under) | 250–320k |
| cbcch-table | #2907 | 200,582 (over) | 143–165k |
| ostry-choice | #2908 | 197,785 (over) | 146–175k |
| pgchk-acct | #2909 | 229,779 (over) | 145–215k |
| stkjb-warn | #2910 | 218,964 (over) | 146–175k |
| pgchk-t4 | #2911 | 225,162 (over) | 145–215k |
| sblog-checks | #2912 | 237,057 (over) | 146–175k |
| lngav-lists | #2913 | 274,359 (over) | 190–265k |

- **Every stream ran on `claude-sonnet-5-6`. Every band is labelled `@sonnet-5-5`.** By the skill's own rule a figure from other dials is "band does not apply", so none of the overruns above is a variance against its band. **They do show the bands need re-measuring on 5-6:**
  - The floor (`tokens − messages`) reads **111.9–113.4k** across the set, against 110.0–111.4k on 2026-12-19. It is comparable across dials.
  - Ordinary-row streams (146–175k) read **190–256k** on 5-6. Ten readings, all over.
  - Page checks (#pgchk) read **225–243k**. Price the next ones at 220–250k.
  - A single-file schema PR read 201k (cbcch-table). A schema PR with readers read 189k (unqsh) and 274k (lngav).
- **console-ready (#2887, Opus/medium, band `unmeasured`) is not in the count.** I did not establish whether a plan created it.
- **The counter for `816` starts at 0.** Plan 30 batch 3 (ostry-story, sblog-live, pgchk-t5) is running and counts towards `816`.

## Where things stand

- **Plan 30 (agreed 2026-12-29, "Yes, all nine"):** batches 1 and 2 merged (#2907, #2909–#2913). **Batch 3 started 2026-12-29 on his word:** ostry-story (port 3001, carries the migration), sblog-live (3002), pgchk-t5 (3003).
- Mode: **he starts each batch**. A start the app began on its own was refused: *"Start sessions only on the user's own words to you here"*. His next plain message worked.
- **#9b0vq:** nothing to build. t4 closes once a release carries 0654/0655 and the planner opens Cashflow on production with a six-month window.
- **Tomorrow's candidates, from the top epic down:** #stkjb t2 (probably a migration); #y1dqu t3+t4 (one schema PR); #lngav t2 (removing the Languages card from the shelter's Website page); #ostry t7 (after t6); #onebx; #gotxt t3; and #pgchk t6, under the standing rule.

## Decisions taken in this stretch (his words are in the backlog and memory)

- **#upsgp is DROPPED for good**, 2026-12-28: *"I never want to see this coming back again"*. Never plan, raise or re-file the Pi UPS watcher, Pi timing or staged shutdown.
- **One #pgchk task per batch**, standing until he says stop.
- **A blood test's lab date wins over its visit date** (*"blood tests are very rarely incorrect with dates"*). Tukata's visit was moved to 2026-05-05 on production; the receipts are in `.local/production-receipt-2026-12-28-tukata-*.json`.
- **The receipt test stops at 60** (2026-12-29, *"yes stop at 60"*). qwen2.5vl:7b put the right supplier first on 27 of 60 (45%), against 45 (75%) from Claude's text. 41 of its replies got stuck repeating themselves (#2905).
- **#ostry t6 moved after #ostry t8** because t6 needs a migration the plan had not said. t8 ran in its place (#2908).

## Production

- `--status --env production` read on 2026-12-29: **651 applied, 7 pending (0651–0657).** #2913 has since added **0658**, so a release now carries **eight** migrations, and #ostry's adds a ninth. **0656 and 0658 must reach production before their code is deployed**, or the console's Contact tab fails.
- **Still his:** the production Worker deploy with `--secrets` (BACKUP_R2_*), the phfst-cache deploys, and the post-release checks (stkjb `check-production calendar-pending`, stpie `measure-storage`, 9b0vq t4).
- **#drtre t3 is held:** `GOOGLE_DRIVE_ROOT_FOLDER_ID` is a Worker secret, so changing `.env.deploy.production` changes where production writes at the next `--secrets` deploy. That needs his decision first.

## Asked or offered, and not answered

- **Findings from streams, not filed. Offer each to him one at a time; file nothing without his yes:**
  - CI's `sql-harnesses` job shows green but runs nothing: the secret `TEST_SUPABASE_ACCESS_TOKEN` is missing (#2901, #2912).
  - The password page shows the bills list's subtitle, from commit 663c7565a (#2909).
  - The archived resident record should include blood test values once the form writes them (#2907).
  - The events list's photo counts will read low past about 1,000 event photos (#2903).
  - `/access-requested` takes 3–13 s to start answering on test (#2904).
  - On dev, the console's address check stalls the dev server (#2913).
  - `stock_diet_forecast()` and `stock_medication_forecast()` have the same slow pattern #2897 fixed.
  - Home says "holding area full" for a shelter with no holding area.
  - The backlog has no task for the Thai caption read or the iPhone check of the welcome video (#2899).
  - From earlier: the manual says "Lanna Care for Animals" on every shelter; the app holds a read-and-write R2 token; `check-home-cards` fails; `check-features-schema` fails on dev (14 vs 13); `check-doctor-multi-clinic.mjs` is broken; one receipt photo is on two bills; the six water readings and voided bills' readings.
- Everything under this heading in `814` is still unfiled.

## Incident worth knowing

- **2026-12-28: an interrupted call left NUL bytes in the shared `.git/config`,** in the main checkout's `.git/index`, and across the main checkout's `docs/backlog-tasks.json`. The repairs:
  - the config's NULs were stripped and `backlog`'s tracking re-added (the damaged copy is at `.git/config.nul-damaged-2026-12-28`);
  - the index was rebuilt with `git reset`;
  - the file was restored with `git checkout --`.
  - `git fsck` came back clean. If git behaves oddly in any worktree, check `.git/config` for NULs first.

## Owed by the planner

- **`/clean-streams`:** every merged worktree from plans 27–30, plus rcsim-model and the handover worktrees. Check slgap-matches' transcript first (from `814`).
- **Republish the backlog page** (`bills-tally`, `gen-backlog.mjs`, the grep check, then the existing artifact).
- **Re-band on sonnet-5-6** in the skill's table, from the readings above.
- **Next morning:** measure plan 30 batch 3 from its PR comments.
