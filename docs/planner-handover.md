# Planner handover — edition `807`, 2026-12-23

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `806`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `804` back to `792` for them (`git show <commit>:docs/planner-handover.md`). Everything in `806` stands unless this edition says otherwise.

**Written on time this round:** the tenth plan's nine streams are the nine that trigger it. Lutan chose to plan the eleventh in the same chat first ("Plan here now"), then asked for this edition with batch 1 running.

---

## Where things stand

- **The tenth plan (2026-12-23) is FINISHED.** All nine merged (#2680-#2688).
- **The eleventh plan (2026-12-23) is IN FLIGHT: eight streams, not nine.** Batch 2 has two because the other candidates edit the same navigation files. `.plan-day.md` holds it. Mode both plans: **he starts each batch**; he says "start the streams" and the planner starts them with the dials set. Every start today was accepted.
  - **Batch 1, started:** icnsr-icon-search (#icnsr t1, port 3001), mulng-forms-rest (#mulng t11, 3002, "may need a migration"), nvsix-hub-contents (#nvsix t4+t5, 3003).
  - **Batch 2, pending:** nvsix-sidebar-hubs (#nvsix t3+t6), wrtst-stale-harnesses (#wrtst t6).
  - **Batch 3, pending:** nvsix-personal-layout (#nvsix t7, **its migration**), nvsix-manual-pages (#nvsix t9), fmspl-list-splits (#fmspl t5).
- **The Fable code review is closed** (corrected into `806` by #2679): its 55 findings are the four stories `#crmst` `#crshd` `#crcld` `#crwnt`, each first task `decision` by Lutan. Not stream work until he picks.
- **Both Bills epics remain blocked** on his bills review (#blimp t26), the Director session (#bbase t36), the photographs (#blimp t18), and, confirmed again by the rehearsal below, the ingredient map (#blimp t52) and the properties (#blimp t46).

## Streams covered (merged, planned, since `806`): nine

- **Tenth plan, batch 1:** ostry-resident-story (#2680), lrnnm-alias-tables (#2681), mulng-editor-panels (#2682).
- **Batch 2:** evart-event-time (#2683, `0610`), wpubl-projects-residents (#2684), wrtst-driven-paths (#2685).
- **Batch 3:** wpubl-adoption-updates (#2686), nvsix-six-hubs (#2687), ostry-archive-origin (#2688, `0611`).
- **Not counted:** #2689 (the second UAT bills rehearsal write-up), an unplanned session's PR.

## Usage, read 2026-12-23 from each PR's `stream-usage:` comment (all Sonnet 5.5, low: dials match every band)

| stream | tokens | band | reading |
|---|---|---|---|
| ostry-resident-story | 174k | 155-200k | inside |
| lrnnm-alias-tables | 200k | 170-290k | inside |
| mulng-editor-panels | 223k | 340-460k | **not a reading: `finished=blocked`** (did 18 of 34 forms; stopped by its own judgement, well inside the band) |
| evart-event-time | 207k | 190-265k | inside |
| wpubl-projects-residents | 211k | 220-290k | under |
| wrtst-driven-paths | 210k | 250-320k | under |
| wpubl-adoption-updates | 187k | 180-230k | inside |
| nvsix-six-hubs | 228k | 340-460k | **far under** |
| ostry-archive-origin | 197k | 190-265k | inside |

- **Floor (`tokens − messages`): 110.7-112.0k** across the nine, against 110.0-111.4k on 2026-12-19. Three readings of exactly 110.7k (evart, nvsix, ostry-archive). Recorded, no cause offered.
- **Three unders, and a pattern worth one sentence:** all three were priced on rows that assume discovery (replicated surface, instrument, Large), but each had a merged pattern or a design file handed over in the brief. nvsix-six-hubs at 228k against "Large" is the clearest: t1's registry made it routing, not a rebuild. **Do not lower the rows on three readings;** band a stream with a merged twin one row cheaper and see whether it holds.
- **No stream was interrupted;** the one nudge was #2687 going CONFLICTING after its siblings merged (it synced and merged on the planner's message).

## Due at the next release

- **Migrations `0599` to `0611` to production and UAT.** `806`'s order stands (`0600`'s count first; `0604`, `0607`, `0608`, `0609` before the Worker deploy). **Add `0610` and `0611`, both before the deploy:** the event form reads `start_time`/`end_time`/`map_url`, and the intake page now selects `group_origins.archived_at`.
- **UAT is behind `main` on migrations:** the rehearsal measured `0604`-`0610` missing, and `0611` has merged since.
- `806`'s note on `edit_origins` (held by no role) stands; #2688's Archive/Restore also asks it.

## Asked or offered, and not answered

- Everything under `805` and `806` still stands, including **#blimp t44's answer ("At its location") still not written onto the task.**
- **#ostry t3's open question, raised by #2680:** should the PUBLIC adoption page carry the same origin-story link the resident page now has (the item recommends yes)? Not yet put to him.
- **#wrtst t4, raised by #2685:** the driven-path runner (`scripts/drive-critical-paths.mjs`) is local only. Running it in CI needs a CI-only database with its own secret and a PR job that serves the app. Options not yet put to him.

## Found, worth knowing (not filed: offer each to him first, as `CLAUDE.md` 2026-12-21 requires)

- **The second UAT bills rehearsal (#2689, decision file holds counts only):** 1,009 bills loaded; UAT holds six ingredients only (Kibble/Eggs/Dog food misses, cups versus kilos, medicines in the food rows) = #blimp t52; 145 utility rows with no premises = #blimp t46; 158 lines kinded Electricity/Water/Gas or Vet appointment on bills of another kind (blanked in a private copy: needs a sheet or converter fix); bill 710's discount is +30, should be −30; 44 vet bills got no visit (22 no resident, 13 unmatched pet name). **The line-kind refusals and bill 710 may already be tasks on #blimp; check before offering.**
- **From #2681 (lrnnm):** retire the stock alias file once the table holds its rows; add a medication option to the stock form; lab-mark aliases (CBC, PCR) have no table (a migration, if wanted). #lrnnm itself is ticked closed.
- **From #2682 (mulng):** table column headings still read "Name (Thai)" from the dictionary; belongs with t10. #mulng t10 (the third language) **stays unbuilt by his standing rule: no Vietnamese yet.**
- **From #2684 (wpubl):** `setProjectFolderPublic` had no permission check of its own and now asks `projects.publish`; worth asking whether other `set…Public` actions have the same gap. **Campaigns still show their old Publish button beside the panel** (from `806`, still true).
- **From #2687 (nvsix):** `/admin/setup` not in the registry, `/admin/security` on no hub, label-only tiles needing sentences: **all three folded into the nvsix-hub-contents brief**, so offer them only if that stream does not close them.
- **From #2688 (ostry):** no dev origin has residents, so "an archived origin still shows on its residents" is proved by reading the code only; listed as manual in its test plan.

## Owed by the planner

- **Everything under `806`'s "Owed by the planner" stands:** the project-dates backfill on production, the production Residents reading (#rsslo t1), measuring `806`'s eighteen streams (this edition read only the tenth plan's nine), and `/clean-streams`.
- **`/clean-streams` now covers the tenth plan's nine worktrees too.** Leave `uat-bills-rehearsal` (held) and `visit-docs-loader`. **Clear nothing of the eleventh plan's in-flight batch.**
- **Batches 2 and 3 of the eleventh plan**, set up as each prior batch merges; the counter for the next edition starts at 0 with them.
