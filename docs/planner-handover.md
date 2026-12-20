# Planner handover — edition `802`, 2026-12-20

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `801`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `800`, `799`, `798`, `793` and `792` for them (`git show <commit>:docs/planner-handover.md`).

---

## Where things stand

- **The third plan of 2026-12-20 is on its last batch.** Two sessions were still running when this was written, 20:45 local: `shelter-health-graphs` (`#dhlth` t3, t4) and `regional-settings` (`#regst` t1, migration 0589 expected). **Check both merged before planning.** Then the next `/plan-day` starts fresh. `.plan-day.md` holds the plan.
- **Mode: he starts each batch.** The planner sets up the next batch when one merges and hands back the list; he says "start the streams" and the planner starts them with the dials set.
- **A bigger-model test is due at 22:00 on 2026-12-20**, from the planner chat that wrote this (`#z04wr` t15). Results: `.local/extraction-real-PERSONAL-DATA/results-30b.jsonl`. **It dies if that chat closes.** No such file, or fewer than 13 rows, means run it again on a quiet PC; the command is in `.plan-day.md`. Lutan is waiting on it to decide about buying a machine (`#z04wr` t10). Already measured: both small models are right on lab dates and figures, weak on supplier names and invoice numbers, and take 4 to 5 minutes a page here. The failures are wrong answers, not slowness.

## Streams covered (merged, planned, since `801`): twenty-seven

- **2026-12-19, fourth plan:** bill-reason-schema (#2558), residents-paging (#2559), invoice-loose-ends (#2560), clinic-map-drop (#2561), bill-reason-app (#2562), update-words-or-photo (#2563), holding-photo-doors (#2564), slip-makes-bill (#2565), awaiting-way-in (#2566).
- **2026-12-20, model measurements he brought forward:** worker-reach-probe (#2567), read-real-documents (#2568), photo-match-eval (#2569, #2570).
- **Second plan:** invoice-in-expenses (#2571), list-fixes (#2572), slip-match (#2573), donations-in-files (#2574), forms-hold-files (#2575, #2577), review-hub-shape (#2576), enclosure-tags-wording (#2578), review-hub (#2579).
- **Third plan so far:** photos-no-resident (#2581), waiting-lists (#2582), slip-reader (#2583), time-zone-report (#2584), slip-review-sheet (#2585, #2587), shelter-health-counts (#2586), learned-names-design (#2588).

Not counted: bills-loose-ends (#2580), an extra he approved outside the plan. **The counter restarts at 0**; the two still running count towards the next edition.

## Measured (all `sonnet-5-5/low`, from the `stream-usage:` comments)

**Floor (`tokens − messages`): 110.0k to 113.6k**, most between 110.0 and 111.6.

**19 of 26 readings in band.** `photo-match-eval` is not a reading: it stopped for want of data.

- **Over:** review-hub-shape 309.2 and time-zone-report 213.1 (both 145–190), photos-no-resident 296.5 (230–290), read-real-documents 256.6 (180–250), awaiting-way-in 232.1 (180–230). The extra, bills-loose-ends, ran 322.8 (230–290).
- **Under:** forms-hold-files 179.6 (200–270; it had skipped its browser proof), donations-in-files 197.6 (200–265).

**Two rows changed in the skill, on those readings:** a report that must prove its claims on dev, and one more kind of held file.

## Asked or offered, and not answered

- **One answer per payee on the slips spreadsheet** (`#slgap` t8), asked 2026-12-20. `slips-review-PERSONAL-DATA.xlsx` is on his Desktop: 1,583 rows, about 473 payees. The planner suggested he waits for it. A slip noted "me" must stay its own question: some are real shelter costs.
- **Learned names, two choices** (`docs/decisions/2026-12-20-learned-names-design.md`): who may delete a remembered name, and one shared page or one per kind. He has not been shown them. Both have a recommendation.
- Offered as bring-forwards, not taken: `#lblsh` (the translation screen shows other shelters' labels) and `#advup` (an adopter's phone never offers videos).
- Still never asked: `#blimp` t53, t44, t45; `#tapvw` t3. One at a time.

## Found, worth knowing

- **Between midnight and 7 am a new bill is dated yesterday**, and the vaccination and blood test due lists count from yesterday (`#regst` t6, a migration). Proved on dev. He was told; it is not planned.
- **Of 1,855 payment slips, 241 match a bill, 365 may and 1,242 have none.** Only the bills loaded so far were there to match. Day and amount alone made wrong matches; the rule now also wants a shared word or the same kind of spending.
- **Translations are most of what is waiting** on dev (676 of 857), so the new graph mostly follows translation work.
- **What is waiting goes to every existing role except Admin, by its own card.** Lutan's yes, 2026-12-20.
- **Photo matching is parked by him**: 5 of 312 production residents have two or more photos.
- **Read a stream's last message for what it did NOT do.** Two merged without a numbered proof and said so only there (forms-hold-files, slip-review-sheet). Sent back, each found a real fault.
- **A report of a gap is a claim.** The planner told him a job needed no migration on the strength of another PR's sentence, and was wrong. Check it before it reaches him.

## Owed by the planner

- **Before the next app deploy, production and UAT each need `0580` to `0588`**, nine pending, read on both 2026-12-20, plus `0589` if it merged.
- **`#mdryr` t5 before that release:** dev's copies of `0567`, `0571`, `0573`, `0574` came from earlier drafts. Production's recorded checksums all match. Then t4, the backfill.
- **Read-only production counts:** `#rsslo` t1, `#pubfm` t3, `#obvst` t3, `#nodoc` t48.
- **For a person, before release:** the new Thai on adoption updates, the missing-documents list and What is waiting; an Expenses file opened in Excel; File it, Discard and Save to Drive now pressed on real documents (#2582).
- **`advisories.yml` is red every night since 2026-12-10**, and the watch that reports it now works. It names `glob`, `minimatch` and `node-semver`; whether any is reachable in the app was not checked here.
- `#uatrf` t16, `#expac` t9 and `#wsadd` t12 wait on UAT or a fetched backup. `#drtre` t3 is a minute's work on this PC.
- Worktrees: `learned-names-design` and the two above clear with `worktree.mjs done` once their sessions are closed. Leave `visit-docs-loader`: its session is open.
