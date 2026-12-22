# Planner handover — edition `804`, 2026-12-22

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `803`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `803` back to `792` for them (`git show <commit>:docs/planner-handover.md`).

---

## Where things stand

- **Nothing planned is running.** The sixth plan (2026-12-22, nine streams, epic *Bills and expenses — the structure*) has finished: all nine merged. The next `/plan-day` plans from scratch.
- **Mode: he starts each batch.** He did not say "run the day".
- **One stream session is still live:** `uat-bills-rehearsal` (its PR #2640 merged) was sent back by him to build a small follow-up, the CBC/PCR short-name rule in the bills converter, on branch `claude/bills-lab-aliases`. Check that PR merged before clearing its worktree.
- **`.plan-day.md` was NOT rewritten for the bills plan or the sixth plan.** The sixth plan was agreed in the Release session and handed over by message; the bills plan was agreed here. This file is the record of both.
- **Release `0.59.2` is live** on production, test and UAT (Release session, 2026-12-22): migrations `0593`–`0598` on all three. `0599` and `0600` are on dev only.

## Streams covered (merged, planned, since `803`): twenty

- **2026-12-21 plan:** rvhub-names-reader, labels-readers, remembered-names (#2621–#2623); life-story-chapters (#2624), time-zone-step-3 (#2625, `0597`), tag-language-button (#2626); alert-red-duration (#2627), pins-and-recents-schema (#2628, `0598`), adopter-video-anon (#2629).
- **Bills plan (brought forward: bills upload `#blimp`, asked by Lutan 2026-12-21):** sheet-to-loader (#2631), uat-bills-rehearsal (#2640).
- **Sixth plan (2026-12-22):** drive-slow-held-notice (#2634), slip-warning-opens-the-bill (#2635), time-zone-function-owner (#2636, `0599`); time-zone-step-4 (#2638), labels-readers-rest (#2639), residents-page-measure (#2642); currency-outside-bills (#2643), project-folder-dates (#2644), drop-th-columns (#2645, `0600`).

Not counted: uat-base-mirror (`#blimp` t39), stopped by its own step zero with no PR (UAT already matched production; t39 ticked). **The counter restarts at 0.**

**No usage figures in this edition.** Measurement is once a day; all twenty are read next morning from their `stream-usage:` comments. residents-page-measure's stream recorded a missing session start as `unmeasured`.

## Bills upload (`#blimp`): where it is

- **The rehearsal ran on UAT (#2640)** from his workbook via the new converter (#2631): 56 visits and 25 delivery bills on UAT. UAT's refresh failed twice today (login tables before `0.59.2`; then **an error in the Meme table**, not investigated) so he ruled: rehearse on UAT as it stood.
- **His act-on list is v3 on his Desktop**, 14 rows (Fix 1, blood test not made 6, sheet cell 7). The 8 deposits: 380/637 stand alone, 588/645 need the final bill named, 590/704/755/764 need the animal in the vet-appointment column.
- **Excluded and why:** bill 468 held back (paper bill to find); 70 vet rows hit the deceased lock (`#blimp` t53: his answer is "yes, if on or before the death", but the lock refuses it, so it needs a migration nobody has planned); 15 Wualai Agricultural bills wait on whether it is the same shop as Wualai pet shop; prescriptions he enters by hand.
- **Next:** his final pass on the sheet, then `#blimp` t26 (his review) and t29 (production load, his).

## Asked or offered, and not answered

- **Currency:** campaigns, donations, the tax pack, the e-donation export and the shop are not converted; three questions for him in `docs/decisions/2026-12-22-currency-outside-bills.md`.
- **The deceased-lock migration for the bills load** (above): not offered as a stream yet.
- **Filing the streams' findings** (below): none put to him yet. Do not write them to the backlog without his yes.

## Found, worth knowing (not filed)

- **drop-th-columns was four times its brief.** #2639 named one reader left; dev also had 23 views, 26 sync triggers and 4 functions on the `_th` columns. A "nothing left" from a code grep is not a catalogue sweep: query `pg_get_functiondef`/`pg_views` before briefing any column drop.
- **`0600` on production needs a check first:** the column-versus-`labels` count (39 pairs matched on dev) must be taken on production before the release applies it.
- **Three hand-run checks still read the dropped columns:** `check-lifecycle-guards`, `check-map-rooms`, `check-public-enclosures`. A website-settings draft made before `0600` carries `_th` keys and would be refused on approve.
- **Time zone step 4 is partial though t8 is ticked:** `health-snapshot` (`record_waiting_totals()`) still stamps the Bangkok day and needs a migration; ~400 call sites use the default zone (only matters for a non-Thai shelter).
- **`loadRolePermissions` sets `is_admin: role.key === 'admin'`** (labels-readers-rest): a read of a role by its key.
- **Residents page:** no quiet-machine reading (siblings built for 30+ minutes). Loaded runs point at the server render, not the count or the client. 230 disposable `ZZ Measure` residents are on dev.
- **The vet-visit "being kept" line reuses the Bills photo wording** (#2634).

## Owed by the planner

- **Production residents reading (`#rsslo` t1):** `node scripts/measure-residents-list.mjs --env production --queries-only --rounds 5` on a quiet PC; the page half needs `next start`.
- **`#pjdat` t5:** the production backfill ran 2026-12-22 (Temple Puppies renamed, date kept). The Drive folder still carries the old name until someone saves Edit details on it; t5 stays open until then.
- **Next release:** `0599`, `0600` to production and UAT, after the `0600` count above. `#mdryr` t5: dev's `EDITED AFTER APPLY` list is eight files (`0567`, `0571`, `0573`, `0574`, `0583`, `0586`, `0588`, `0598`).
- **`advisories.yml` red every night since 2026-12-12** while `audit:register` exits 0 locally; nobody has read the nightly's log. `tenancy-catalogue` should clear once `0599` reaches production.
- **Still open from `803`:** `#obvst` t3, `#nodoc` t48, `#pubfm` t3 production reads; the test `SEND_EMAIL_HOOK_SECRET` rotation walk-through.
- **Worktrees:** clear the sixth plan's nine, the bills plan's three and the 2026-12-21 plan's nine with `/clean-streams` (check each PR's `stream-usage:` comment first). Leave `visit-docs-loader` and `view-labels` (held).
