# Planner handover — edition `805`, 2026-12-22

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `804`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `804` back to `792` for them (`git show <commit>:docs/planner-handover.md`).

**Written early, on Lutan's request, with batch 3 still running.** The merged-stream count is 6, not 9.

---

## Where things stand

- **The seventh plan (2026-12-22) is in batch 3, which is RUNNING.** Started by Lutan's word, with the dials set:
  - `deceased-visit-lock` (`#blimp` t62, **the batch's one migration, expected `0603`; merges first**), port 3002, `local_fcd41b38-ed31-4ca5-a9f2-3f22451c8f37`
  - `learned-names-animals` (`#lrnnm` t4), port 3006, `local_9d2f6de7-dd5c-41ce-ad10-436932f88988`
  - `nav-registry` (`#nvsix` t1), port 3012, `local_17426b6f-a069-4356-93e4-abfd5d6635b4`
  - **Before planning again:** read those three PRs (`gh pr list --state all --head claude/<slug>`); they are the plan's last three.
- **Mode: he starts each batch.** `.plan-day.md` is current: it holds the plan, the swap below and the dials table.
- **Swap, Lutan 2026-12-22:** `#blimp` t62 (filed today on his yes) took batch 3's migration slot; `enclosure-description-schema` (`#encsn` t3) moved to a later plan.
- **A start refused on an app-begun turn, quoted:** *"Start sessions only on the user's own words to you here; this turn runs an automated event"*. He had said "start the streams" while the last worktree was still installing; the start ran on the install's notification turn. **Wait for the install inside his turn, or expect to ask again.**

## Streams covered (merged, planned, since `804`): six

- **Batch 1:** time-zone-step-5 (#2648), vet-flag-merge (#2649, `0601`), admin-pins-recents (#2650).
- **Batch 2:** learned-names-schema (#2651, `0602`), bills-form-split (#2652), story-media-page (#2653).

Not counted: #2647 (the CBC/PCR lab aliases), built by `uat-bills-rehearsal` on his instruction, outside the plan. **No usage figures in this edition:** all six are read tomorrow morning from their `stream-usage:` comments, with batch 3. vet-flag-merge posted `merged=pending` (it commented before merging; the merge was 08:55Z).

## Bills upload (`#blimp`): where it is

- **One vet flag (#2649):** `is_clinic` is gone; `is_vet` is the flag. On dev, 6 clinic-only suppliers got `is_vet`. It also repointed 3 policies, a trigger, the column guard, `remove_clinic` and 3 foreign keys that a code grep would not have shown.
- **The rehearsal's act-on list is now v4 on his Desktop** (dry run on his current sheet, nothing written to UAT): sheet-cell rows 7 to 0; Fix group empty; deceased-lock refusals 70 to **71**. Left: 6 'blood test not made' rows: bills 7, 8, 10 (No resident, nothing to do), bill 20 (Happy Animal Hospital, should clear with #2649), bills 187 and 482 (not vet appointments in the sheet: his call).
- **t62, the deceased lock, is in batch 3.** Once it merges, re-run the UAT rehearsal dry run: the 71 should become visits, and the 7 non-clinic-supplier bills should clear with #2649.
- Unchanged: 8 deposits stand alone (t60 his), bill 468 held, 15 Wualai Agricultural bills wait, t26 his review, t29 the production load.

## Asked or offered, and not answered

- Everything listed under `804` still stands (currency's three questions; filing the streams' findings).
- **`#fmspl` t4** (which other pages follow the bills split) is his, after he has looked at `/bills/new`.
- **`#lifst`** is closed by #2653, but the one-page story is not built: chapters 1 and 4-6 of `2026-12-21-life-story-chapters.md` still have no public data path. Whether to file a successor is his.

## Found, worth knowing (not filed: offer each to him first)

- **`#lrnnm` t3 is NOT done:** `src/app/bills/actions.ts:153` learns a supplier name only when a slip is attached, not when a person corrects a bill's supplier (learned-names-schema, #2651). Still open; nobody is building it.
- **`remove_clinic` now clears `is_vet`**, so removing a clinic also drops that supplier's medicine VAT rule (#2649).
- **`0602` was edited after it was applied to dev** (literal `rls_definer` policies, to satisfy CI); add it to `#mdryr`'s list: `0567`, `0571`, `0573`, `0574`, `0583`, `0586`, `0588`, `0598`, `0602`.
- **The dev sign-in's shared `admin` login is signed out by another stream's sign-in**; it broke admin-pins-recents' driven runs twice. `--label` or a per-port admin would fix it.
- **Admin's "home page" is `/admin`** (where Admin lands); pins and recents live there (#2650). The 41st-pin message, mobile width and the Thai strings were not driven.
- **time-zone-step-5 (#2648):** `check-shelter-today` fails on dev in section D, a `clinics` lookup fails, and `record_waiting_totals()` still stamps the Bangkok day (needs a migration). It merged without re-running the local gates after a conflict in `scripts/load-bills.mjs`; CI ran the same four.
- **story-media-page (#2653):** no video data on dev, so 'no video downloads until played' was not seen; `/adopt/media/[id]` is the new public page.
- **The navigation design was a draft in `.local/`, never committed** (`2026-12-22-navigation-two-surfaces.draft.md`, by its own header meant for the first building stream's PR). nav-registry stopped on it; the planner pointed it there and it commits the file in its PR. **A brief must not name a decision file as on main without `ls` on main.**
- **The streams check counts a merged-but-not-cleared worktree's migration** (it printed MORE THAN ONE MIGRATION with vet-flag-merge, learned-names-schema and view-labels). Read the PR state before believing it.

## Owed by the planner

- **Tomorrow morning:** measure all nine of the seventh plan's streams together (step 3), then `/clean-streams`: the seventh plan's nine worktrees, plus everything `804` listed. Leave `visit-docs-loader` and `view-labels` (held).
- **After t62 merges:** the UAT rehearsal dry run again (above).
- **Next release:** `0599`, `0600`, `0601`, `0602` (and `0603` if t62 lands) to production and UAT. The `0600` column-versus-`labels` count on production still comes first.
- Everything else under `804`'s "Owed by the planner" stands unchanged.
