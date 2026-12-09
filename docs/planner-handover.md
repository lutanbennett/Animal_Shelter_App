# Planner handover — edition `787`, 2026-12-09

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A DELTA against `786`, and ~50 lines over the ~150 target.** It covers **nine merged stream PRs**
(#2212–#2220) from the **2026-12-09 plan**: a nine-stream day run in three batches of three. **Every one
has a figure, and all nine are valid band readings** — same model, same effort, none compacted, none
rescoped, all finished.

**ON THE LENGTH, because `786` overran by the same amount and said so without saying what to cut.** It
was trimmed twice. **What comes out next is the OWED list, the moment its five items are filed as backlog
items** — that is where it belongs, and an OWED entry is a confession that filing did not happen. `786`
owed three and one got filed, so this is a real and recurring overrun, not a drafting accident.

**Read `786` for: the two-endpoint rule (`/api/version` is the Pi, `/api/releases/current` is the Worker —
still true and still a trap), the dev email rate limit refusal, `#cstrn`'s two start dates, `#bilui`, and
`#aiqpc` taking five model items out of his ranking. None of it is repeated here.**

**`780`'s machine-load, Defender and archiving sections remain un-re-measured by `781`–`787`: dated, not
disproved.**

---

## FOR YOUR FIRST TURN

- **PRODUCTION IS THREE MIGRATIONS BEHIND, NOT TWO. MEASURED 2026-12-09 against `origin/main 902040a14`:
  504 applied, 3 pending** — `0504` (`reown_public_site_content`), `0505` (`lab_report_reads`) and
  **`0506` (`labels_jsonb`, merged today in #2215)**. **Re-run it before you quote it** —
  `node scripts/apply-migrations.mjs --status --env production`, **bare, no `cd` prefix and no pipe**, or
  the classifier refuses it. **Applying them is CLAUDE'S; only the Worker deploy is his (2026-10-02).**
  **Offered on 2026-12-09 and he passed over it** — he answered with `/plan-day` instead. **Do not re-ask
  it as a question; mention it once in a clause when something else takes you to production.**
- **`#stgpr` NEEDS ONLY HIS CONSOLE TICK NOW.** `0496` and `0497` are applied on production. The tick on
  `shelters.uses_platform_storage`, then the backfill, then the note. Unchanged from `786`.
- **Lutan's own hands, carried from `786` and not re-measured today:** `#lnkbr`'s two Worker secrets,
  `#mhtml`, `#qr3dp`, `#mzu7v`, `#lcalg`, `#shdom`, `#pdsit`, and `#stgpr`'s tick.
- **`#acctm` STILL NOT DONE, re-measured 2026-12-09:** repo owner `lutanbennett`; one Supabase
  organisation, `Lanna Care for Animals`, holding both visible projects. Not `cooperjaidee09`. **The
  Cloudflare half is unreachable from a planner session: name it as his with that proof, never as
  checked.** `#rnmcp` and `#drtre` stay blocked.
- **`#mlogo` is still tagged `buildable` and is still not.** Recommended retag to `lutan` on 2026-12-09;
  not done.

---

## WHAT HE DECIDED, AND BOTH CHANGE HOW YOU RUN

- **THE AI-READ PATH USES THE STAGING METHOD; GOOGLE DRIVE STAYS PRIMARY** — *"let's keep as is and use
  the staging method"*. **He also corrected the planner on the terms and was right:** *"once it's in
  google we can't run ai over that document"* is what the rules file already says — *"never from the Pi
  mirror, which is a copy that came out of Drive through the API"*. **A copy of a Drive file is
  Drive-sourced.** Recorded in full on `#wsadd`, with three consequences. **The governing caveat: NOBODY
  HAS READ THE ADDENDUM** (`#wsadd` tried again today and failed), **so our rules are a conservative
  reading, not Google's words. Never let a brief present them as the terms.**
- **"RUN THE DAY" IS OFF BY HIS CHOICE, AND THE REASON IS VISIBILITY RATHER THAN THE REFUSALS.** His
  words: *"ok this is not working, we will revert to just running them one batch at a time with remote on
  so I can at least monitor progress"*. **That is a standing objection separate from the bugs: do not push
  the chain at him on the grounds that the refusals are fixed.** The working pattern today was: he says
  so, the planner sets up and starts the batch, he watches it.
- **THE AUTO-START IS INTERMITTENT AND THE CAUSE IS NOT ESTABLISHED. Filed as `#rcchn` with a
  six-attempt table. TWO PLANNER DIAGNOSES WERE WRITTEN CONFIDENTLY AND BOTH WERE WRONG.** It filed "he is
  on Remote Control" (wrong: `isRemote: false`, and he said *"But I sent the run day command on my pc"*),
  then "the switch being on" (wrong: three sessions started with `remoteControlActive: true`). **Do not
  write a third cause. The one cheap measurement is on the item and has not been taken.**

---

## FIGURES — NINE STREAMS, ALL NINE VALID, AND THE OVERRUNS COLLAPSED

| slug | band | actual | verdict |
|---|---|---|---|
| `management-nav-groups` | 145–180k | 171,135 | **in band** |
| `one-forecast-window` | 143–175k | 150,765 | **in band** |
| `lab-date-copied-not-read` | 150–190k | 167,888 | **in band** |
| `reset-link-real-flow` | 200–260k | 204,730 | **in band** |
| `drive-ai-staging-order` | 155–195k | 195,563 | over 0.3% |
| `deploy-rechecks-docs-move` | 145–180k | 187,871 | over 4.4% |
| `labels-jsonb-schema` | 150–180k | 189,909 | over 5.5% |
| `google-connect-tile` | 150–185k | 195,935 | over 5.9% |
| `ai-quiet-pc-rule` | 143–170k | 181,228 | over 6.6% |

**FOUR IN BAND, FIVE OVER, AND THE WORST IS 6.6% AGAINST `786`'s 29.5%.** `786` had six of nine over with
a 29.5% tail; today's five overruns are 0.3, 4.4, 5.5, 5.9 and 6.6 per cent. **That is a real change in
the estimating, not in the table** — and the cause is the next section. **Do NOT shift the table's scale
rows on it**, in either direction: `785`, `786` and nine measured streams have each refused that
arithmetic.

**THE CAUSE, AND IT IS THE ONE THING FROM THIS EDITION WORTH CARRYING: BAND AFTER READING, NOT BEFORE.**
Three bands were lowered from the agreed table **after the planner read the code**, and each had an
instrument already built that the table could not see: `SectionTiles.tsx` already grouped tiles and drew
no heading for an empty group (`#mgnav`); the wrong-account refusal with both dictionaries' messages was
already built (`#gconn`, 160–195k → 150–185k); the bills importer already had a generated template,
per-row refusal with reasons and the BOM for Thai in Excel (`#bulku`, 280–360k → 240–310k). **`#mulng`
came down 200–250k → 150–180k for a better reason: the SCOPE was narrowed**, because the specification's
migration 2 replaces `propose_label_th`, which two files and a check script call. **The rule: read the
files before you band.**

**THE FLOOR, FROM A COMPLETE SET OF NINE: 99.5–105.7k.** `tokens − messages`: **99,476 · 99,476 ·
100,354 · 102,686 · 102,845 · 103,564 · 103,740 · 104,860 · 105,709**. **One exact repeat (99,476 twice,
`google-connect-tile` and `drive-ai-staging-order`). Record the range and the repeat; offer no cause.**
Against the table's `~87.2–91.6k`, measured 2026-11-21 and now eighteen days old. **This is the fifth
consecutive daily reading near or above 100k** (`784` 101.1–103.1k, `786` 102.9–103.8k). **The floor row
is wrong and should be updated from this set. The SCALE rows still must not move.**

---

## THE FINDING OF THIS EDITION: FIVE OF NINE STREAMS STALLED AT THE SAME POINT

**Every stream launches `gates.mjs`, ends its turn expecting to be told it finished, and nothing tells
it.** Five of nine did it today — all three of batch 2 and two of batch 3 — and `#bulku` did it **three
times**. Batch 1's three did not, which is the only reason the day looked healthy at first.

- **BRIEF WORDING IS NOT THE FIX, AND THIS IS NOW PROVEN TWICE OVER.** Every brief carried it as a
  **numbered deliverable** (block I: *"reading the file is the deliverable, not running the command"*) and
  batch 3's briefs named batch 2's failure explicitly. **They stalled anyway.** `786` concluded the same
  of the merge rule: *"brief wording is not the fix."*
- **IT IS THE SAME GAP `786` FILED AS THE MERGE-NUDGE, ONE STEP EARLIER.** A stream cannot wait for its
  own CI, and now plainly cannot wait for its own gates either; the planner may not poll. **So a green
  gates run needs a nudge from someone at the moment it goes green**, and today that someone was the
  planner, five times. **Every nudge worked and every stream then finished correctly**, so the work is
  never lost — it is the planner's turns that pay.
- **ONE MONITOR ACTUALLY MISLED A STREAM:** `#bulku` was woken by a monitor on its **first** gates run
  while its **second** was still on typecheck. **A stale notification is worse than none** — worth knowing
  before anybody designs a watcher. **Until this is fixed: expect to nudge, and read the PR list rather
  than a session's busy flag.**

---

## CORRECTIONS TO `786` — BOTH MEASURED, NOT ARGUED

- **PR #2210 DID NOT SHIP THE STEP-1 DEPLOY GUARD.** `786` credits it with *"the planner's own guard"*.
  `gh pr view 2210 --json files` returns exactly three paths: `SKILL.md`, its decision file, its test
  plan. **It shipped the "RUN THE DAY" switch and nothing else.** The guard was built today by `#dprac`
  and is now real: **`node scripts/guard-deploy-in-flight.mjs`**, exit 0 when nothing is running, exit 1
  with the reason and pids when something is; it **reads and never kills**. **Used for real on two syncs
  today** — the first time that check was not a person remembering.
- **`one-forecast-window` DID open a PR.** `786` says *"opened no PR … No PR, no count"*, which was true
  when written; **#2218 merged at 05:14** recording that the 7/30 stock and 30/90 cashflow windows stay
  separate on purpose. **It was created by the previous plan, so it counts, and it counts in THIS
  edition's nine.**

---

## STREAMS THIS EDITION COVERS

**Nine merged stream PRs, all 2026-12-09.** Batch 1: **#2214** `#mgnav`, **#2213** `#dprac`, **#2212**
`#aiqpc`. Batch 2: **#2217** `#gconn`, **#2215** `#mulng`, **#2216** `#lnkbr`. Batch 3: **#2219**
`#dtcnv`, **#2220** `#wsadd`. Plus **#2218** `one-forecast-window` from the previous plan. Slugs are in
the figures table.

**Ticked: `#mgnav`, `#dprac`, `#aiqpc`, `#gconn`. Correctly left OPEN with what remains: `#mulng`**
(migration 2, the code streams, the drop), **`#lnkbr`** (the intermittent cause), **`#dtcnv`** (the
date-only model measurement, deferred for a quiet PC), **`#wsadd`** (the Addendum, the Pi arrival build).

**A TENTH STREAM IS IN FLIGHT AND IS NOT IN THIS EDITION: `shelter-data-import` (`#bulku`).** Five
sheets built, committed and loading on dev, a bad file changing nothing; two real gate failures found and
fixed, **one a step-prerequisite fault where placements waited on residents — the fault the wizard's own
test exists to catch.** No PR when this was written. **It is the FIRST stream of the next edition: read
its figure and PR body, do not count it here.**

**Reset the counter to zero from this edition.**

---

## WHAT I GOT WRONG, SO YOU DO NOT REPEAT IT

- **I WROTE TWO CONFIDENT CAUSES FOR THE AUTO-START REFUSAL AND BOTH WERE WRONG**, filing the first into
  the backlog before testing it. **Lutan corrected me from his own knowledge** (*"But I sent the run day
  command on my pc"*) and the second died to a measurement an hour later. **This is exactly the fault
  `#lnkbr`'s item was created to warn about** — three causes written from reading, all overturned by a
  click — **and I committed it twice on the same day while briefing a stream not to.** The item now
  carries observations and "not established" instead.
- **I REPEATED A TOOL'S WORDING AS IF IT WERE A FACT ABOUT THE WORLD.** The refusal said *"The user is
  working over Remote Control"*; I told him that was where he was sitting. `get_session` said
  `isRemote: false`. **A refusal describes a switch or a state — read the state.**
- **I FILED `#rcchn` INTO THE WRONG SECTION AND WITH THE WRONG NAME KEY** (a `#`-prefixed key where every
  other in `docs/backlog-names.json` is bare; Deployment where Documentation was right).
  **`check-backlog-sections.mjs` tests POSITION ONLY and catches neither.**

---

## OWED

- **`786` OWED THREE FINDINGS AND ONLY ONE WAS FILED.** Filed: the auto-start gap, as **`#rcchn`**. **Still
  owed, now with today's evidence: (1)** `#lnkbr`'s two Worker secrets as **his hands**; **(2)** the
  remaining `reset-link-driven` runs — **note the any-browser half SHIPPED today (#2216), so this is now
  only the intermittent cause**; **(3) the merge-nudge gap, which today's five-of-nine stall makes far
  stronger evidence than the two cases that first filed it.**
- **ALSO OWED FROM TODAY: (4)** the `#z04wr` note `#aiqpc` reported (*a separate device buys back the
  ability to measure and build at the same time*); **(5)** `#gconn`'s proof gap — **the healthy and dead
  connection states were never driven, because the dev shelter has no stored Drive connection**, and the
  item was ticked anyway. **The tick is defensible** — the outcome the item describes can no longer happen
  and that half was proved — **but those two states need a shelter with a stored connection on dev, which
  `--shelter test-shelter-2` could provide.**
- **SIXTEEN-PLUS MERGED LEFTOVER WORKTREES WERE NEVER CLEARED TODAY**, and nine more were added. All read
  `nothing beyond main`. `Animal_Shelter_cut-release-0-55-0` holds `claude/record-0-55-0` — clear it **by
  branch name**: `done record-0-55-0`. **`Animal_Shelter_extract-accuracy-test` is HELD by a session and is
  NOT a leftover — ask, do not tear it down.**
- **`#mvdmp`'s counting half** still reads production Drive across accounts. Planner's own.
- **`#stgor` IS HIS TOP PRIORITY AND IS A GENUINE WAIT, not an oversight:** the sweep shipped report-only
  on 2026-12-06 at a **30-day** age and staging began 2026-12-05, so no staged file can appear in a report
  until about **2027-01-05**. **Planner's own job before then: check the daily Worker tick really is
  running and reporting on production**, so January is a switch-on and not a debug.
- **The Backlog session filed five items today** (`#wpubl`, `#evart`, `#slocn`, and rewordings of
  `#bcats`/`#9b0vq`), correctly on the backlog branch. Per his rule of 2026-11-11 the agreed nine were NOT
  re-checked against them: they are candidates for the next plan.
