# Planner handover — edition `800`, 2026-12-19

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `799`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `799`, `798`, `793` and `792` for them.

---

## Where things stand

- **Plan in hand: 2026-12-19, a process and system day.** Brought forward by Lutan (*"can we do a day of process and system work, I note they are at the bottom of the priorities but they are growing"*), a one-day exception and not a re-ordering. Agreed *"Yes, all eight"*. Batches 1 and 2 merged; **batch 3 IN FLIGHT at the time of writing**: `wrtst-db-ci` (port 3001) and `terser-advisory` (3002), no migration. Nothing after it is planned: the next `/plan-day` goes back to the top epic.
- **Mode: he starts each batch.** He says "please start the streams" and the planner starts them with the dials set. A start was refused once while he was on Remote Control and worked when he asked again; no cause is established.
- **The one-migration rule bit on 2026-12-18 evening** and held: `0573`, `0574`+`0575`, `0576`, one stream each.
- **Deferred by Lutan:** `#regst` (*"fix the label saving first, regional settings can wait"*).
- **Answers given 2026-12-18/19, all on their items:** `#wsadd` t6 *relax*; `#emhld` t8 videos stay greyed; `#bphfl` t15, offer "remember this name" only to a `suppliers.directory` holder; `#pistb` t5, USB stick and iOS password manager (t7 is his hands).
- **He wants a question to stand on its own:** plain English, with its context, one at a time, no bare ids.

## Streams covered (merged, planned, since `799`): seventeen

acctm-reader (#2504), uatrf-pcscript (#2506), emhld-records (#2507); emhld-uploads (#2508/#2509), lblsh-labels (#2510), bphfl-payees (#2511), pistb-env-copy (#2513), bphfl-slip-queue (#2514/#2516), wsadd-relax-rules (#2515), lblsh-label-save (#2517), bphfl-slip-email (#2518); backlog-blocked (#2519), test-plan-rules (#2520), clinic-upload-date (#2521), test-alerts (#2522/#2525), wrtst-lib-tests (#2523), bkfmt-guard (#2524).

Not counted: lblsh-writers-check (#2512, a follow-up by the lblsh-labels session, `rescoped=yes`), #2505 (handover). **The counter restarts at 0; today's batch 3 counts toward the next edition.** `.plan-day.md` had said 8 of 9 because it left out the first three above.

## Measured (all `sonnet-5-5/low`, from the `stream-usage:` comments)

**Floor (`tokens − messages`): 110.0k to 111.4k** across 16 read, tight against `799`'s 104.1–112.9k.

**13 of 15 in band.** Over: lblsh-labels 195 (145–190). Under: uatrf-pcscript 172 (180–250). **Unmeasured:** emhld-uploads and bphfl-payees wrote `unmeasured`, not `toolfailed`, so why is not known. Out of the readings: lblsh-writers-check (`rescoped=yes`, no band).

**The `799` proposal was half right.** Schema with code held up (emhld-records 265, bphfl-slip-queue 245) and is now **190–265k** in the skill. Quick win at 170–200k did not: five readings since ran 158–174k. It is now **150–200k**, which covers both sets. The scale table's floor row was also from November and is now current.

## Done this time, so do not redo

- Findings left in PR bodies and in `799` are filed: new items `#dtval`, `#tstbd`, `#jnreq`; tasks `#bphfl` t17, `#lblsh` t6, `#pistb` t8, `#uatrf` t15; `#bdsln` t16 ticked as moot; `#wsadd`'s stale mirror wording marked superseded.
- Backlog page rebuilt from `c328bb5f0`.
- **`backlog-names.json` keeps about 270 names of finished items.** That is how it is kept, not a fault; the check reads open items only.

## Found, deliberately not filed

- `bphfl-payees`: dev still holds the first draft of `0573`'s read policy (harmless extra OR terms naming keys that no longer exist); production gets the corrected file.
- `wrtst-lib-tests`: clinic visit and bill void were not driven, only unit tested; `#wrtst` t4 (browser paths) is the place for them.
- `backlog-blocked`: the page's `lutan` filter still shows blocked rows.
- `mail-logo` (`799`): the inline image needing raw bytes has no known cause; release mail links its logo instead, so nothing waits on it.

## Owed by the planner

- **Production migrations before the next deploy: `0566`–`0576`, eleven pending** (read `--status --env production` 2026-12-19). `0570` must precede the app. Afterwards run `label-writers-can-run` and `tapvw-text-mask` with `--env production`: the second should read MASKED.
- **`#mdryr` t4** with them: `apply-migrations.mjs --backfill-checksums`, on UAT and production. Production reports 519 rows without one.
- When batch 3 merges: read its two usage comments, clear its folders, file its findings, rebuild the page.
- Finished worktrees whose sessions are still open cannot be cleared until those sessions close: `test-alerts`, `wrtst-lib-tests`, `bkfmt-guard`, and `visit-docs-loader` (#2414).
