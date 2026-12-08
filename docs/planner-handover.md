# Planner handover — edition `784`, 2026-12-08

**A DELTA against `783`.** It covers **fourteen planned streams across TWO plans** — the whole of
2026-12-07 (eight merged PRs; one stream opened none) and the first six of 2026-12-08 — because the nine
mark was passed on 2026-12-07 and the edition was not written. **That is the first thing to know about
this edition: it is late, and it was written when Lutan asked for it rather than when the counter said
so.** Zero PRs open at the time of writing, other than this one.

**Nothing in `780`'s machine-load, Defender or archiving sections was re-measured, and `781`–`783` did
not re-measure them either; treat those readings as dated rather than disproved.**

---

## FOR YOUR FIRST TURN

- **PRODUCTION IS FIVE MIGRATIONS BEHIND, AND THIS IS A FRESH MEASUREMENT, NOT `783`'S.** Measured
  2026-12-08 against `origin/main 1a7a5caec`: **498 applied, 5 pending — `0498`, `0499`, `0500`, `0501`,
  `0502`.** `783` said two (`0496`, `0497`); those are now applied and five more have arrived.
  **Re-run it yourself before you quote it** — `node scripts/apply-migrations.mjs --status --env
  production`, **bare, with no `cd` prefix and no pipe**, or the classifier refuses it. The runner
  applies everything pending, so "five migrations" is one command, not five.
- **APPLYING THEM IS NOT HIS.** `apply-migrations.mjs --env production` is Claude's; only the **Worker
  deploy** is his, by his instruction of 2026-10-02. Do not list this under his hands, as earlier
  editions have.
- **2026-12-08'S PLAN: SIX MERGED, BATCH 3 SET UP AND NOT OPENED.** Batch 1 — `files-flat-view`
  **#2180**, `onboarding-wizard` **#2181**, `backup-folder-origin` **#2179**; batch 2 —
  `translations-by-language` **#2182**, `drive-tree-convention` **#2183**, `extract-accuracy-test`
  **#2184**. Batch 3's worktrees and briefs exist — `spending-tally` (3008, carries `0503`),
  `files-page-kinds` (3009), `move-scripts-no-dumps` (3010) — **and no session has been opened for any
  of them.** `.plan-day.md` holds the tables.
- **58 open items, each tagged and named.** Both sync directions read zero. **The backlog PAGE has not
  been republished since 2026-12-07** — he was offered it twice and said not now, so it is stale by
  roughly a dozen edits. Offer it once; do not press it.
- **Lutan's own hands, re-checked rather than carried forward:**
  - **`#bktok` is DONE and must come off the list.** The 16 old dumps were trashed; `783` still listed
    it. **It is also how `#bkwho` was found** (below).
  - **The production Worker deploy**, by his standing instruction of 2026-10-02.
  - **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, still set nowhere** (what `#shdom` and `#lcalg` wait on).
  - **The three Supabase auth mail templates.**
  - **`#acctm`'s Google account moves — still not done, measured 2026-12-08:**
    `gh repo view lutanbennett/Animal_Shelter_App --json owner` returns `lutanbennett`, so the GitHub
    transfer has not happened. **Supabase and Cloudflare are a look at those dashboards and are NOT
    established either way** — do not report them as checked.
  - **`#qr3dp`'s print run, outdoor phone scan and weathered sample.**
  - **`#dvtwo` is DONE** — the director's Drive copy was trashed and the item ticked on 2026-12-08.

---

## HIS NEW RULE, AND IT CHANGES WHAT A BATCH MAY CONTAIN

**Lutan, 2026-12-08:** *"A lesson here for streams that require AI testing, they should be done outside
of normal batch work when the PC is quiet."* **And his own correction minutes later, which is the half
that must not be lost:** *"If it's on another device it's fine but this PC is trying to do builds in
parallel with AI testing and it struggles to do both."*

**So it is a CONTENTION rule, not a ban on planning AI work**, and it expires the day a model runs
somewhere else. Filed as **`#aiqpc`** with the full reasoning, because a rule recorded only in a
decision file does not reach the planner — which is exactly how *"analyse by card, not by role"* was
broken within an hour of being written down.

**What it cost before he said it, and the cost was not the slowdown.** `extract-accuracy-test` held two
8B models warm at once (Ollama keeps one resident ~5 minutes after use) while a sibling ran `next
build`: **13.8 GB of models plus 5.2 GB of build on a 32 GB machine, free memory 0.7 GB, swapping.** He
noticed it as a general slowdown and asked what had started. **Every timing taken in that window
measured the swap rather than the model and had to be discarded** — the same fault that cost a bisect
stream on 2026-11-02, already in `CLAUDE.md` for Lighthouse and not previously extended to local models.

**Three practical consequences for you:**

- **Never plan a model-running stream beside streams that build.** `#slow5` was pencilled into
  2026-12-08's batch 3 and had to be swapped out for `#mvdmp` **because of his own rule** — that swap is
  his, not a re-plan.
- **Diagnosing a slowdown on his PC: look at MEMORY first, not CPU.** CPU read 100% and was the symptom;
  0.7 GB free of 31.8 was the cause. `ollama ps` and working-set size answer it in one call.
- **Accuracy survives a swapping window; timings do not.** Say which you are keeping.

---

## THE STREAM THAT PAID FOR ITSELF, AND THE ONE FINDING WORTH CARRYING

`extract-accuracy-test` (**#2184**) answered `#xtrac`: **can a local model read the fields off a lab
report?** **Yes, with one sharp exception.** Lab values **120/120**, bill totals **24/24**, and no model
ever refused a field that was there. **Dates are the weak field** — of 12, the text model got 5 cold and
**12 when given layout notes**; the image model 2 cold, 7 guided, and **0 of 4 Thai-calendar dates.**

**The finding that matters more than the headline:** layout notes cut silent wrong answers from 13 to 4.
**Lutan predicted it before it was measured** — *"the accumulated knowledge is the asset, not the
model"* — and it is now measured. **Quote it with the stream's own caveat:** it wrote those notes knowing
where the traps were, so **that is an upper bound, not a forecast.**

**Filed from it:** **`#dtcnv`** (have the model copy the date as printed and a script convert it — the
*model reads, script writes and refuses* pattern, and a Buddhist-era year is arithmetic a script does
perfectly and a model guesses); notes on **`#z04wr`** (one 8B model ≈ 7 GB; a text page ~50 s, a
**scanned** page ~3.7 min, CPU only — **an input to the buy decision, not an argument to buy**, and
document reading is a different workload from the assistant); and on **`#slow5`** (`qwen3-vl:8b`
**ignores `think: false`** but a pre-filled closed think block works — check the flag took effect before
recording any figure).

---

## WHAT I GOT WRONG, SO YOU DO NOT REPEAT IT

- **A BRIEF WRITTEN FROM AN ITEM'S OWN PROSE GETS OBEYED AND IS SOMETIMES WRONG.** `account-ownership-read`
  (2026-12-07) was briefed from `#acctm`'s stale text asserting two facts were unread; they had been read
  the day before and committed. The stream stopped at step zero, correctly, and opened no PR. **Cost: one
  stream's setup. A briefing defect, not a stream defect.**
- **IT HAPPENED AGAIN THE NEXT DAY, AND THE SECOND TIME I CAUGHT IT.** `#mulng`'s `STILL OPEN` list was
  stale in two places — `0493` had already made the public views per-language and
  `src/lib/translations/queries.ts:33` already asks for a language. **What the item did not mention was
  the real blocker: a dedicated Thai COLUMN per field**, 51 migration files mentioning `name_th`. The
  brief handed that over as evidence to confirm or contradict. **The lesson both times: an item is a
  claim about the past, never evidence about now — open the file.**
- **A BRIEF THAT ASKS FOR A MEASUREMENT MUST SAY WHO ELSE IS ON THE MACHINE.** Mine told
  `extract-accuracy-test` to *record* the machine load and not to benchmark during a build, but never
  told it to run one model at a time. **Recording a constraint is not imposing one.**
- **Two streams of 2026-12-07 overran their bands and both were batch 3's**: `export-check-clean`
  188,577 against 150–185k (**over by 2%**, on the day's narrowest band at 35k wide) and
  `files-explorer-folders` 232,477 against 185–220k (**6%**). **A narrow band is the likeliest to be
  missed, and 2% is not evidence about estimating.**

---

## FIGURES

**2026-12-07, a complete set of nine — five in band, two over, one not a reading, one unmeasured:**
`script-path-guards` 194,094 (185–220k, in); `language-detect-author` 187,105 (165–200k, in);
`calendar-name-stored` 192,881 (165–200k, in); `storage-archival-measure` 210,324 (185–220k, in);
`admin-nav-groups` 184,177 (180–215k, in); `export-check-clean` 188,577 (150–185k, **over**);
`files-explorer-folders` 232,477 (185–220k, **over**); `shelter-subdomain-day-one` 153,013
(**`compacted=yes`, NOT a reading**); `account-ownership-read` **unmeasured, no PR**.

**THE FLOOR IS 101–103k FOR A THIRD DAY, AND THE BAND TABLE'S FLOOR ROW IS SEVENTEEN DAYS OLD.**
2026-12-07's complete set: 101,067 / 101,462 / 101,499 / 102,344 / 102,344 / 102,656 / 102,656 /
103,057. **Two exact repeats again** (102,344 twice, 102,656 twice) across different briefs, work and
file counts — **record the repeats and offer no cause.** `783` read 101.1–103.0k. The table says
`~87.2–91.6k`, measured 2026-11-21. **It is overdue re-measurement, and shifting it does NOT license
shifting the scale rows** — those were measured from actuals, each already containing its own day's
floor, and nine streams once disproved that arithmetic.

**2026-12-08 LAGS BY DESIGN: only `extract-accuracy-test` has a figure** — 214,763 against 175–215k,
just inside, but **`rescoped=yes`** (I corrected its brief twice mid-flight), so it is **not evidence
about estimating in either direction.** **#2179, #2180, #2181, #2182 and #2183 have no figure yet**;
read them next morning from their PR comments, which do not expire.

---

## STREAMS THIS EDITION COVERS

**2026-12-07 (8 merged PRs of 9 planned):** #2166 `script-path-guards`, #2167 `language-detect-author`,
#2170 `calendar-name-stored`, #2171 `storage-archival-measure`, #2172 `admin-nav-groups`, #2174
`export-check-clean`, #2176 `files-explorer-folders`, #2178 `shelter-subdomain-day-one`.
`account-ownership-read` **opened no PR** and does not count.

**2026-12-08 (6 merged):** #2179 `backup-folder-origin`, #2180 `files-flat-view`, #2181
`onboarding-wizard`, #2182 `translations-by-language`, #2183 `drive-tree-convention`, #2184
`extract-accuracy-test`.

**NOT counted, because a plan did not create them** (`#2168` `storage-note`, `#2169`
`adopter-files-display`, `#2173` `assistant-tool-trim`, `#2175` `playing-card-sheet-schema`, `#2177`
`playing-card-sheet`). **Reset the counter to zero from this edition.**

---

## OWED, AND BE HONEST ABOUT THE OLDEST ONE

- **`783`'s seven stream findings are STILL unverified as filed. This edition is the FOURTH to carry
  that sentence forward.** Either verify them or say plainly that nobody will; carrying it a fifth time
  is worse than dropping it, because it reads as a live commitment.
- **`#cstrn` is answered and buildable** — his figures and start dates are on the item, nothing is left
  to decide, and `spending-tally` is briefed to build it. **Two dates he has not given (the domain's
  purchase and the three one-offs) change no total: ask once when the page needs them, never as a
  blocker.**
- **`#slow5` and `#dtcnv` both need a quiet machine** (`#aiqpc`). Neither belongs in a batch.
- **`#mvdmp`'s counting half is the planner's**, not a worktree's: it reads production Drive across more
  than one account.
