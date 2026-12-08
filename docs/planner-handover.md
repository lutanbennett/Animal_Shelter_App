# Planner handover — edition `785`, 2026-12-08

**A DELTA against `784`.** It covers **nine planned streams**, all from the **second plan of 2026-12-08** —
`784` was written this morning and the day then ran a second full set. Two streams of batch 3 were in flight
at the time of writing and have no figures.

**Nothing in `780`'s machine-load, Defender or archiving sections was re-measured, and `781`–`784` did not
re-measure them either; treat those readings as dated rather than disproved.**

---

## FOR YOUR FIRST TURN

- **PRODUCTION IS SIX MIGRATIONS BEHIND, FRESHLY MEASURED.** 2026-12-08 against `origin/main c3f5195a4`:
  **498 applied, 6 pending — `0498`, `0499`, `0500`, `0501`, `0502`, `0503`.** `784` said five; `0503`
  (`platform_costs`, from `spending-tally`) has arrived since. **Re-run it yourself before you quote it** —
  `node scripts/apply-migrations.mjs --status --env production`, **bare, with no `cd` prefix and no pipe**, or
  the classifier refuses it. The runner applies everything pending, so this is one command, not six.
  **Applying them is CLAUDE'S; only the Worker deploy is his** (2026-10-02).
- **BATCH 3 OF THE SECOND PLAN IS IN FLIGHT, NOT DONE.** `deferred-note-reach` (`#dfnrg`, port 3006) and
  `drive-ai-terms-guard` (`#wsadd`, port 3005) were started on his instruction and had not reported when this
  was written. **Read their PRs for figures and findings before planning anything that touches
  `scripts/check-deferred-notes.mjs`, `src/lib/releases.ts` or a new `scripts/check-*.mjs`.**
- **55 open items, each tagged and named. BOTH SYNC DIRECTIONS READ ZERO** (`origin/main..origin/backlog` and
  the reverse), so **the backlog page can be republished safely right now** — and it has not been since
  2026-12-07. He was offered it three times across two editions and passed each time. **Offer it once; do not
  press it.**
- **Production is serving `0.54.2` at sha `e1ff53c03`** (read from `/api/version`, 2026-12-08).
- **Lutan's own hands, re-measured rather than carried forward:**
  - **`#acctm`'s Google account moves — STILL NOT DONE, and now measured on two of three halves.**
    `gh repo view lutanbennett/Animal_Shelter_App --json owner` returns `lutanbennett`, and the Supabase
    Management API reports **both** projects (`dbkodyyxxhtygxcxmfcu` production, `qxkmhwybjggxvsfxsxbd` dev) in
    organisation **`Lanna Care for Animals`**, not `cooperjaidee09`. **The Cloudflare half is not reachable
    from a planner session: name it as his with its proof quoted, never as checked.**
  - **`#rnmcp` and `#drtre` are both BLOCKED behind `#acctm`** — his 3rd and 4th priorities. Say so when he
    asks why his own ranking is not being built.
  - **`#mhtml`**: the three Supabase auth mail templates.
  - **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, set nowhere** (`#shdom`, `#lcalg`).
  - **`#qr3dp`**: the print run, outdoor phone scan and weathered sample.
  - **`#stgpr`**: ticking the shelter on the platform console. Nothing else can do it.
  - **`#mzu7v`**: the Home Assistant panel is on his own network — a look, not a command.
- **The planner's own, not a stream's:** the six migrations above; `#starc` and `#stdrf`, which both wait on
  one read-only command (`node scripts/measure-storage.mjs --env production` — the script and the written
  options already exist from 2026-12-07); and `#mvdmp`'s counting half, which reads production Drive across
  accounts.

---

## WHAT HE CORRECTED TODAY, AND BOTH WERE THE PLANNER'S FAULT

- **`#clmod`'S PREMISE WAS FALSE AND HE CAUGHT IT IN ONE LINE.** The item's title said *"THE SHELTER'S CALENDAR
  IS ON THE DIRECTOR'S PERSONAL GMAIL"*. His answer: *"the calendar is on lannacareforanimals@gmail.com which
  is the shelter's gmail acocunt. I don't know what this is trying to solve but that statement is false and
  could have been checked in 2 seconds by checking the system actual state."* **The phrase came from an
  earlier version's *"her gmail account"*, was read as a personal account, written into the title, and then
  taken as established by every later reader — including the planner that put it in a batch.** The item is
  rewritten: the custody argument is gone, the passage is marked `SUPERSEDED` in place, and what is left is
  small (a wrong revocation sentence in two decision files, nothing reporting an overwritten connection,
  `cooperjaidee`'s publishing status). **It is not his and it is not blocked.**
- **HE DEPRIORITISED THE THIRD LANGUAGE.** *"Third language is lower priority, can we move something else up
  the queue to replace that"* — so `#mulng` came out of a batch it had been put in on the strength of its
  ranking. **His priorities list is a steer, not a standing order; he will re-rank mid-plan.**

---

## THE PROCESS FAILURE WORTH MORE THAN ANY FINDING TODAY

**A stream merged a PR with a BLOCKING check red, and `main` was left failing.** `shelter-logo-on-mail`
merged **#2194** with `hard-coded-security` and `backlog-tags` both red. Its own words: *"I read a truncated
check list and did not stop on the run's `failure`."* `hard-coded-security` was a real finding —
`shelterMailLogoUrl` was missing from `docs/service-role-sites-registry.json` — and that job **blocks**.

**And the fix was never verified by CI.** **#2195** added the register entry, and because it touched only
`docs/`, `check-docs-only.mjs` judged it docs-only and **every real check SKIPPED**. So the repair for a
blocking security-register failure merged with the security check not run. **The planner established `main`
was clean by running `check-hard-coded-security.mjs` and `check-backlog-tags.mjs` by hand** — both exit 0,
*"no coded security outside the Admin bypass"*.

**Three things for you, and the first one is a brief change:**

- **Put it in the brief: do not read a truncated check list.** `gh pr checks <n>` output is long and gets
  cut; **count the non-pass lines, or read the run's own `conclusion`.** `CLAUDE.md` already says to confirm
  `headSha` matches; it does not say *read all of it*, and that is the gap this cost.
- **A docs-only follow-up to a code failure is a trap.** When a fix lands in `docs/` the real checks skip, so
  **the only proof is running the check yourself.** Do that rather than reading the PR's green tick.
- **`backlog-tags` judges one PR's diff only** and said so; on `main` it reads 0 changed items and passes. A
  red there is not always a repository fault.

---

## FIGURES — AND THE PATTERN IS THE FINDING

**Six streams measured, all on the dials their bands were set on, none compacted, none rescoped. FIVE OF SIX
OVERRAN.**

| slug | band | actual | verdict |
|---|---|---|---|
| `trial-signin-proof` | 150–185k | 188,822 | **over 2%** |
| `local-dump-retention` | 143–170k | 181,228 | **over 6.6%** |
| `password-reset-asks` | 175–215k | 247,021 | **over 15%** |
| `ai-lessons-file` | 150–180k | 192,498 | **over 7%** |
| `ci-checks-own-their-cause` | 180–220k | 205,202 | in band |
| `shelter-logo-on-mail` | 175–215k | 248,274 | **over 15%** |

**THE ONE THAT LANDED WAS THE WIDEST BAND AND THE ONLY BRIEF CARRYING A GENUINE OPEN QUESTION** — two folded
items at 180–220k, written as *"the investigation is the deliverable even if the fix is small"*.

**Both 15% overruns had a HIDDEN SECOND PHASE the band never priced**, and that is the lesson rather than
"bands are too low": `password-reset-asks` had a red check to fix and three planner nudges; `shelter-logo-on-mail`
needed a second PR. **Ask of every brief: what is the SECOND thing this stream will have to do if the first
does not work?** A band that prices only the happy path is not a band.

**Do NOT shift the table's scale rows on the strength of this.** Five readings from one day, under briefs this
planner wrote, are evidence about *this planner's estimating*, not about the rows — which were measured from
actuals across many days. **Nine streams once disproved exactly that arithmetic.**

**The floor could not be re-derived honestly this edition**: `messages` was floor-sized on two of six, and the
day ran two plans, so a single daily floor would mix them. `784` read 101.1–103.1k three days running, against
the table's `~87.2–91.6k` measured 2026-11-21 and now eighteen days old. **It is overdue; measure it from one
complete set, not from these six.**

---

## STREAMS THIS EDITION COVERS

**Nine planned streams, merged 2026-12-08 after `784` (PR #2187) merged at 07:27.** From the FIRST plan's
batch 3: **#2188** `spending-tally` (`#cstrn`), **#2185** `move-scripts-no-dumps` (`#mvdmp`), **#2186**
`files-page-kinds`. From the SECOND plan: batch 1 — **#2189** `trial-signin-proof` (`#trlgs`), **#2190**
`local-dump-retention` (`#bkprn`), **#2191** `password-reset-asks` (`#rstsk`); batch 2 — **#2192**
`ai-lessons-file` (`#kbase`), **#2193** `ci-checks-own-their-cause` (`#nulbn`, `#ckdev`), **#2194** + **#2195**
`shelter-logo-on-mail` (`#mlogo`, one stream, one count).

**`#2185` and `#2186` are numbered BELOW the handover's own PR but merged AFTER it** — count by merge time, not
by number. A filter on `number > 2186` misses them, and did.

**Reset the counter to zero from this edition.** Batch 3's two streams count toward the NEXT nine.

---

## WHAT I GOT WRONG, SO YOU DO NOT REPEAT IT

- **I TOLD A STREAM A FILE DID NOT EXIST WHEN IT DID, AND THE ITEM HAD SAID SO.** `#kbase`'s brief led with
  *"there is no such file — no commit has ever added one on any branch"*, proved three ways. **All three ways
  only searched the repository.** `lessons.md` lives on his OneDrive, outside the repo, **because it names
  residents and labs** — and `#xtrac` says exactly that. **`git log --all` is not evidence about a file nobody
  ever intended to commit.** The stream caught it at step zero and shipped the right shape: a public half in
  the repo (`docs/extraction-knowledge.md`, rules and measurements, no names) beside the private file. **Step
  zero caught the BRIEF again, which is the third time in three editions it has earned its space.**
- **A FOLDED STREAM WORKED, AND IT IS WORTH REPEATING.** `#ckdev`+`#nulbn` in one PR came in **in band**, the
  only one that did. They were the same kind of work in the same place. **Two items, one floor.**
- **A BRIEF THAT HANDS OVER A DISAGREEMENT GETS A BETTER ANSWER THAN ONE THAT ASSERTS.** `#nulbn` told the
  stream to put its guard in `scripts/lib/readonly-checks.mjs`; the planner read that file, judged it wrong
  (live-database SQL, project ref, token) and **handed it over as a question**. The stream contradicted the
  item and built `scripts/check-no-nul.mjs` standalone with its own CI job. **That is now the established
  shape for a file-level check — cite #2193 rather than re-arguing it.**

---

## OWED

- **`783`'s seven stream findings: DROPPED, 2026-12-08, BY HIS DECISION.** Asked directly whether to verify
  them or drop the line after four editions carried it unchecked, he chose **drop**. **Do not reinstate it and
  do not re-ask.** It is recorded here so the next edition does not resurrect it from `783`.
- **`#bilui`, filed on the backlog branch by ANOTHER chat on 2026-12-08, asks for his morning** — walk the
  bills journey with him, before `#bcats`, seven real receipts ready and eight questions. **Not this
  planner's, and it wants a guided session rather than a stream.**
- **`#cstrn` is BUILT (#2188) and still owes two start dates** — Google Drive's and the internet share's. He
  gave the AI subscription's. **Guessing them would invent about 650 THB. Ask once; never as a blocker.**
- **`#aiqpc` holds: `#xtrac`, `#imatc`, `#dtcnv`, `#slow5`, `#z04wr` all run a model and none belongs in a
  batch.** His own rule took out his 8th and 9th priorities today. **Tell him that when he asks why his
  ranking is not being built.**
- **The pool of stream-ready work was EIGHT deep today, not nine.** Said to him plainly rather than padded.
  **"Nine is a target, not a quota" is real; use it.**
