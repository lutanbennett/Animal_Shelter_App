# Planner handover — edition `808`, 2026-12-24

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `807`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `804` back to `792` for them (`git show <commit>:docs/planner-handover.md`). Everything in `807` and `806` stands unless this edition says otherwise.

**Written late:** the count passed nine during the twelfth plan (sixteen planned streams since `807`). Lutan asked for it once the twelfth plan had finished.

---

## Where things stand

- **The eleventh plan (2026-12-23) is FINISHED:** eight streams, nine PRs (nvsix-personal-layout shipped schema and app as two).
- **The twelfth plan (2026-12-23/24) is FINISHED:** eight streams in three batches (3, 3, 2). Mode both plans: **he starts each batch** with "start the streams"; the planner starts the sessions with the dials set. Every start was accepted.
- **No plan is in flight.** `.plan-day.md` still describes the eleventh plan and was never updated for the twelfth: **overwrite it at the next `/plan-day`, do not resume from it.**
- **Both Bills epics remain blocked** as in `807` (#blimp t26, #bbase t36, #blimp t18, t52, t46).
- **UAT is up to date on migrations to `0616`** (the uat-bills-rehearsal session applied `0604`-`0616`), and that session has since cleared and re-loaded UAT's bills (#2711; below). `0617` is not on UAT. **Production is untouched.**

## Streams covered (merged, planned, since `807`): sixteen

- **Eleventh plan:** nvsix-hub-contents (#2691), icnsr-icon-search (#2693), mulng-forms-rest (#2694), nvsix-sidebar-hubs (#2695), wrtst-stale-harnesses (#2696), nvsix-personal-layout (#2697 `0612` + #2700), nvsix-manual-pages (#2698), fmspl-list-splits (#2699).
- **Twelfth plan:** vdocl-lookup (#2701), whopd-schema (#2703, `0615`), card-gate-fixes (#2704), bagcs-packs (#2705), harness-checks (#2707), whopd-app (#2708), shrgr-seed (#2710, `0617`), cpdup-publish (#2712).
- **Not counted (unplanned, uat-bills-rehearsal):** #2702 (`0613` no-op, `0614`), #2706 (`0616`), #2711 (the loader reads purchase sizes; UAT re-loaded).

## Usage, read 2026-12-24 from each PR's `stream-usage:` comment (all Sonnet 5.5, low: dials match every band)

| stream | tokens | band | reading |
|---|---|---|---|
| nvsix-hub-contents | unmeasured | 185-250k | **not a reading** (comment says `tokens=unmeasured`) |
| icnsr-icon-search | 163k | 180-230k | under |
| mulng-forms-rest | 251k | 340-460k | **far under** (14 of 16 forms; two left need schema) |
| nvsix-sidebar-hubs | 178k | 185-250k | under |
| wrtst-stale-harnesses | 261k | 230-300k | inside |
| nvsix-personal-layout (schema) | 189k | 300-380k shared | the band covered both PRs; together 426k, **over** |
| nvsix-personal-layout (app) | 237k | (above) | |
| nvsix-manual-pages | 180k | 185-250k | under |
| fmspl-list-splits | 221k | 270-340k | under |
| vdocl-lookup | 161k | 180-230k | under |
| whopd-schema | 192k | 150-190k | just over |
| card-gate-fixes | 216k | 200-260k | inside |
| bagcs-packs | 176k | 180-240k | under |
| harness-checks | 202k | 240-300k | under |
| whopd-app | 266k | 230-300k | inside |
| shrgr-seed | 186k | 190-250k | under |
| cpdup-publish | 174k | 180-230k | under |

- **Floor (`tokens − messages`): 110.7-112.3k** across the sixteen readings, against 110.7-112.0k in `807`. Repeats: 111.9k six times, 111.6k three, 111.1k and 110.7k twice each. Recorded, no cause offered.
- **Ten of fifteen readings under, most by 5-20k.** With `807`'s three, the planner is pricing well-briefed streams (file list and fix handed over) about one step too dear. **Recommendation: band such streams at the bottom of their row minus ~15k and watch whether it holds; do not rewrite the table on one day's data.**
- **The one real overrun is the personal layout as a whole:** one band was given for what became two sessions. Band schema and app separately.
- **No stream was interrupted.**

## Due at the next release

- **Migrations to production: `0599` to `0617`.** `806`/`807`'s order stands for `0599`-`0611`. Add, all before the Worker deploy: `0612` (personal nav layout, read by the sidebar), `0613`/`0614` (gas lines need no premises), `0615` (who paid: `login_pay_settings`, `contacts.can_pay_for_things`, `bills_inbox.paid_by_taker`, read by the bill forms), `0616` (vet line animal optional), `0617` (create-shelter seeds defaults again).
- **UAT needs only `0617`.**

## Asked or offered, and not answered

- Everything under `805`-`807` still stands.
- **#rsphl, from #2704:** not a fault. A photos-only login sees Residents because desexing drives sits under Residents → Medical. Whether drives should move is a layout choice for Lutan; not yet put to him.
- **#shrgr, from #2710:** 15 shelters on dev/test were created while the seed call was missing and still have no `site_content`. The stream recommends leaving them and seeding one only if someone uses it. Not yet put to him.
- **#2711:** Lutan's console sync against UAT failed because "the tables don't match". Nobody has looked at why.

## Found, worth knowing (not filed: offer each to him first, as `CLAUDE.md` 2026-12-21 requires)

- **`0605` regression:** `records_awaiting_document` lost `and not record_file_is_held('bill', b.id, null)`, so a bill with a held photo still shows as waiting for its document. The `0586` harness is on `STALE.json` for it. Needs a migration.
- **Seven scripts still read the dropped `clinics` table** (from #2701): `check-clinics-readonly.mjs`, `check-doctor-name.mjs`, `check-doctors.mjs`, `lib/permission-probes.mjs`, `lib/readonly-checks.mjs`, `measure-permission-baseline.mjs`, `probe-role-surface.mjs`.
- **From #2704:** any login holding `resident.record` read now gets a Remembered names tile. Intended by the fix, but worth one line to him.
- **From #2708 (who paid):** the maintenance receipt button has no "I paid" tick; the Thai wording is unreviewed; the remembered "I paid" choice is per browser, not per person. Not proven: a whole bill save with the tick, the photographed-receipt path, a phone look.
- **From #2705:** the loader's full dry run was not done (pieces run on his Hi-Life example instead). #2711 has since loaded UAT with it: 1,012 bills, 2,199,263.36 THB, 2,494 lines, 201 deliveries with 16 unit mismatches (was 94); still 145 utility rows (no premises, #blimp t46), 44 vet bills with no visit, 1 unknown lab mark, many unmatched ingredients (#blimp t52). Counts read from the database, not the Bills screen.
- **From #2694:** `FaqEditor` and `ProductContentEditor` still lack language forms; both need schema.
- **From #2699:** the clinic doctors page and recurring-jobs list were left unsplit.
- **From #2712:** dev campaign "Dev head-check appeal" now carries a one-line story and is a draft.

## Filed this round, with his yes

`#encdt`, `#rmtab`, `#stadm`, `#rjadm` (rewritten by #2707), `#cpdup` (closed by #2712), `#shrgr` (closed by #2710), `#hrsix`, `#rsphl`, `#imone` (one-off vaccines cannot save; **he answered "some vaccines are one-off"**, so it is a migration dropping NOT NULL); tasks `#vdocl` t3, `#mulng` t12, `#lgcch` t5, a sentence on `#rsslo` t1. `#whopd` closed by #2708.

## Owed by the planner

- **Everything under `806`/`807`'s "Owed" stands** (the project-dates backfill on production, #rsslo t1's production reading, `/clean-streams`).
- **`/clean-streams` now covers the eleventh and twelfth plans' worktrees** (all merged; every PR above carries its usage comment, so nothing is lost by clearing). Leave `uat-bills-rehearsal` (held) and `visit-docs-loader`. The stale briefs of `nvsix-personal-layout` and `whopd-schema` are why `worktree.mjs streams` prints MORE THAN ONE MIGRATION; clearing them fixes it.
- **The `cpdup` entry in `docs/backlog-names.json`** is still on the backlog branch; remove it at the next groom.
- **The counter for the next edition starts at 0.**
