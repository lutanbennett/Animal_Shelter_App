# Planner handover — edition `806`, 2026-12-23

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `805`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `804` back to `792` for them (`git show <commit>:docs/planner-handover.md`).

**Written late, on Lutan's request:** 18 planned streams merged since `805`, against the nine that trigger an edition. The planner let the count run past nine across two plans without offering it at nine. Next time, offer at nine.

---

## Where things stand

- **The ninth plan (2026-12-23) is FINISHED.** All three batches merged; no plan is in flight. The next `/plan-day` plans from scratch.
- **Mode both days: he starts each batch.** In practice he says "start the streams" and the planner starts them with the dials set; every start this edition was accepted.
- **Batch 1A, the Fable code review of all of `src/`, is CLOSED (2026-12-23, report 36). Do not plan it again.** It ran in `C:\Development\Animal_Shelter_code-review` on `claude/code-review` and changed no code. **55 findings: Must 3, Should 19, Could 30, Won't 3.** The final report and to-do file are `code-review-report-hour36.pdf` and `code-review-backlog-hour36.md` in `C:\Users\Leidos\OneDrive\Desktop\code-review\`, with its own handover beside them; copies of the findings are in the main checkout's `.local/code-review/`. **The findings are in the backlog as four stories, one per priority (`#crmst`, `#crshd`, `#crcld`, `#crwnt`), each finding a task behind a first task that is Lutan's review of the list**: pick nothing from them until he has done that review. Seven security findings carry a vaguer title there because the repo is public. One Must (animal pages failing to load) was fixed by PR #2674; it still needs a release and a look at the live site. **Not reviewed: the database's own access rules in `supabase/migrations/`**, which the review named as the likeliest place for what is left; that would be a new piece of work and needs his yes.

## Streams covered (merged, planned, since `805`): eighteen

- **Seventh plan, batch 3:** deceased-visit-lock (#2655, `0603`), learned-names-animals (#2656), nav-registry (#2657).
- **Eighth plan:** blimp-uat-accounts (#2660), waiting-trend (#2661, `0604`), residents-speed (#2662); logo-proxy (#2663), pi-swap (#2664), money-format (#2665, `0605`); enclosure-description-schema (#2666, `0606`), wpubl-presses (#2667), more-languages (#2668).
- **Ninth plan:** assistant-card-refusal (#2669), country-settings (#2670, `0607`); label-drafting-languages (#2671, `0608`), home-waiting-counts (#2672), supplier-name-learning (#2673); enclosure-description-show (#2675), website-panel-more (#2676), origins-screen (#2677, `0609`).
- **Not counted:** project-dates (ninth plan) stopped at step zero with nothing to build, so it opened no PR: the backfill script and its decision file were already on main (`a6cf387c6`). Also not counted: the ai-home worktree, set up then removed before any session ran (#ainav t4 says ask him first; he swapped in wpubl-presses).
- **No usage figures in this edition.** All eighteen are read from their `stream-usage:` comments at the next morning's measurement. residents-speed (#2662) posted `tokens=unmeasured` (it did not call the usage tool).

## Due at the next release

- **Migrations `0599` to `0609` to production and UAT** (`0599`-`0602` were already owed in `805`). `0600`'s column-versus-`labels` count on production still comes first. `0604`, `0607`, `0608` and `0609` each change a function or policy that code merged after it calls, so each must be applied **before** the Worker deploy.
- **The new card `edit_origins` (#2677) is held by no role.** Settings → Origins is reachable only by Admin until he gives the card to someone.

## Asked or offered, and not answered

- Everything listed under `805` still stands.
- **#blimp t44 was ANSWERED, and the answer is not yet on the backlog:** "At its location" (2026-12-22, in the plan question). Record it on the task in his words.
- **#regst t10** stays open on his questions: donation, shop and receipt screens still print baht (`price_thb`; receipts were decided Thai), recorded in `docs/decisions/2026-12-22-currency-outside-bills.md`; and the Australia browser pass was not run.

## Found, worth knowing (not filed: offer each to him first, as `CLAUDE.md` 2026-12-21 requires)

- **Translations page cannot see an enclosure's Thai description** (#2675): registering `description` needs a small migration; read how `label_translations()` reads a `labels` key first.
- **`load-visit-docs lookup` fails on dev:** `relation "clinics" does not exist` (#2656; also #2648's section D).
- **The Animal names tab opens only on `suppliers.directory`** (#2656), so a login holding only `resident.record` cannot reach it, though its Forget buttons ask `resident.record`.
- **`/admin/setup` is not in the nav registry** (#2657): its guard names no activity.
- **`check-recurring-job-eligibility` case `L canDoJob(/admin)` fails on dev** before and after #2657.
- **Approving a Thai label draft clears the whole draft row** (#2671), so another language's waiting draft is lost and redrafted.
- **Campaigns keep their old Publish button beside the new panel** (#2676).
- **Re-time Residents against `next start` on a quiet PC** (#2662's suggestion); the production reading is below.
- **Gmail's logo-proxy question is not settled** (#2663): only a real mail and the origin's log would settle it.
- **A planner fault, twice in one plan:** project-dates and the first draft of ai-home were picked without reading the task's state and history. Step zero caught the first. **Read `git log --grep <id>` and every task's `detail` before naming a stream.**

## Owed by the planner

- **Run `scripts/backfill-project-dates.mjs` on production** (dry run first; it refuses if production's folder ids differ from UAT's), then tick #pjdat t5. #pjdat t4 is his decision.
- **The production Residents reading:** `node scripts/measure-residents-list.mjs --env production --queries-only --rounds 5`, on a quiet PC; then decide #rsslo t1.
- **Measure all eighteen streams**, then `/clean-streams`: every finished worktree of the seventh, eighth and ninth plans. **Leave `visit-docs-loader` and `uat-bills-rehearsal` (held). `code-review` is finished (closed 2026-12-23) and can go once its sessions are closed.**
- **After the next UAT rehearsal opportunity:** the dry run `805` asked for after t62 (#2655) has merged.
- Everything else under `805`'s "Owed by the planner" stands unchanged.
