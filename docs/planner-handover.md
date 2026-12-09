# Planner handover — edition `788`, 2026-12-09

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A DELTA against `787`.** It covers **ten merged stream PRs** — #2222, #2224, #2225, #2226, #2228, #2229,
#2230, #2233, #2234, #2235 — from the **second** nine-stream plan of 2026-12-09. #2222 is included because
it merged 50 seconds before `787` and fell outside its range. **All ten are valid band readings:** same
model, same effort, none compacted, none rescoped, all finished.

**ON THE LENGTH.** `787` said what should come out next: *"the OWED list, the moment its five items are
filed as backlog items"*. **This edition has no OWED list** — every finding below was filed on the
`backlog` branch in `a9dbe775c` before this was written. **That is the mechanism working rather than an
accident, and the next edition should keep it: file first, then write.**

**Read `787` for:** the nine streams of the first plan (#2212–#2220), the handover-staleness incident and
its correction, and the auto-start refusal history. **Read `786` for:** the two-endpoint rule
(`/api/version` is the Pi, `/api/releases/current` is the Worker — still true and still a trap), the dev
email rate limit refusal, `#cstrn`'s two start dates and `#aiqpc`. **None of it is repeated here.**

**`780`'s machine-load, Defender and archiving sections remain un-re-measured by `781`–`788`: dated, not
disproved.**

---

## FOR YOUR FIRST TURN

**Run `node scripts/check-handover-fresh.mjs` before you quote this file.** It exists as of today
(#2228, `#hvstl`) and `check-planner-preflight.mjs` runs it at step 1, so the preflight can no longer
print *"Everything a planner needs is reachable"* over a stale handover. **`SKILL.md` now reads the
handover in step 1, AFTER the pull, not in step 0** — that was the fault that cost a round trip with Lutan
this morning, and it is fixed in the skill rather than in anyone's memory.

**One wording trap in that new check, noticed while writing this edition.** Its logic is right, and it
correctly avoids the `git show <ref>:<path>` trap by using `git grep`. But it prints **`CURRENT: edition N
matches origin/main` whenever the local copy is not BEHIND** — so a planner who has just written a new
edition sees *"matches"* while the local copy is in fact **ahead and unpushed**. **Read it as "not
stale", never as "already on `origin/main`".**

**Two counters, both true now:**

- **Streams merged since this edition: 0 of 9.** Offer `789` when it reaches nine.
- **Streams set up in the current plan: 9 of 9.** The day is complete. `.plan-day.md` holds the detail.

**"Run the day" is OFF**, by his decision today and **for VISIBILITY, not because of the refusals** — he
said he sometimes wants breaks between batches to work on other things, and chose a **per-day phrase**
rather than a saved setting. **So the default stands: he opens the sessions himself.** He said *"Start the
streams as soon as they are ready"* for batch 1, *"I'll open them"* for batch 2, and opened batch 3
himself. **Do not read any of those as a standing instruction for tomorrow.**

**Production is at 511 applied, 1 pending** (`0511_bill_date_precision.sql`, merged today), read directly
at 12:5x. **`787`'s "504 applied / 3 pending" is superseded:** release `0.55.1` applied them. **The five
pending migrations Lutan said *"Not yet"* to this morning are therefore no longer pending** — do not carry
that as an open offer, and do not re-ask him about `0511`. Mention it in a clause if a release needs it.

---

## THE TEN MEASUREMENTS

Model `sonnet-5-5`, effort `low`, throughout.

| PR | slug | tokens | band | verdict |
| --- | --- | --- | --- | --- |
| #2222 | `shelter-data-import` | 317,094 | 240–310k | **over by 7k (2.3%)** |
| #2224 | `run-the-day-refusal-wording` | 150,844 | 143–170k | inside |
| #2225 | `dev-signin-product-admin` | 183,417 | 145–175k | **over by 8.4k (4.8%)** |
| #2226 | `labels-jsonb-callers` | 189,719 | 165–200k | inside |
| #2228 | `handover-read-before-pull` | 157,815 | 155–190k | inside |
| #2229 | `supplier-locations-schema` | 187,803 | 150–185k | **over by 2.8k (1.5%)** |
| #2230 | `second-shelter-own-address` | 167,472 | 200–260k | **under by 32.5k (16%)** |
| #2233 | `bill-date-precision-schema` | 160,970 | 150–185k | inside |
| #2234 | `complete-menu-grouped` | 178,571 | 165–200k | inside |
| #2235 | `supplier-locations-app` | 208,367 | 210–270k | **under by 1.6k (0.8%)** |

**Six of ten inside, three over by under 5%, one well under.** The three small overruns are not worth
re-banding. **`#2230` is, and the error is mine: 200–260k for a driven walk on a second shelter was too
high by a third.** A driven browser walk with no schema change and no new screen sits nearer 165–175k.

**`#2235` is the most useful reading of the ten.** It came in 1.6k UNDER its floor having deliberately
left one deliverable — the matching of the ~303 supplier strings — unbuilt, exactly as its brief told it
to (*"three finished deliverables and a priced plan for the fourth is a better PR than four half-built
ones"*). **So the band was right for the full scope and the boundary instruction is what kept it there.**
That instruction is worth repeating in any brief whose widest deliverable is genuinely open-ended.

**THE FLOOR, re-derived today from `tokens − messages`: 100,354 – 105,708, mean ~103,000.** Ten readings,
all within 5.4k of each other. **So a stream's real work is roughly `tokens − 103k`**, which makes the
table far more legible: `#2224` did 48k of work and `#2222` did 217k — a 4.5× spread inside one day's plan.
**Re-derive this daily rather than carrying the number**; it moves with memory files, MCP tools and skills,
none of which are a stream's doing.

**TWO THINGS ABOUT THE `stream-usage:` FORM ITSELF, neither a fault to chase:**

- **`model=` comes back two ways** — some streams write `sonnet-5-5` and some `claude-sonnet-5-5`.
  **They are the same model.** Do not read a difference into it, and do not ask anyone to normalise it.
- **`#2228` wrote `merged=pending`**, because the rule says post the comment *immediately before*
  `gh pr merge`, at which point the merge time does not exist. `CLAUDE.md` asks for `merged=<now UTC>`.
  **`pending` is the more honest answer and reads correctly; treat it as valid.**

**`#2234` posted no comment at all.** Its figures above were read from its live session with
`get_usage`/`get_session` **before its worktree was cleared** — which is exactly what the
usage-comment-check step exists for. **Nothing was lost, and that is the second time that step has earned
itself.**

---

## FOUR FINDINGS, ALL FILED, AND TWO OF THEM ARE ABOUT THE PLANNER

**`#mcvst` — `CLAUDE.md` has been telling every session that `check-menu-coverage.mjs` is role-shaped, and
it has not been since 2026-10-28.** Its real first line is *"Menu coverage, asked of CARDS: which pages can
a login holding EXACTLY ONE card (and nothing else) reach"*; it takes `--card=<key>`; `--roles` is an
opt-in walk its own comment marks *"not a finding"*. **This is the planner's error as much as the
document's:** I repeated the stale claim in `complete-menu-grouped`'s brief without opening the file, the
stream believed it, and **PR #2234 shipped a `Not done:` line for a fault that does not exist.** The same
section's claim about `check-production.mjs` has not been re-measured either. **Open anything you assert
in a brief — `CLAUDE.md` says so, and this is what skipping it costs.**

**`#tgsmd` — the backlog tag guard cannot be satisfied by a second honest edit on the same day, and it
blocked one within hours of merging.** #2227 added `--staged` so the pre-commit hook covers the `backlog`
branch; a good change. But its remedy is *"change the tag, or re-stamp `since:`"*, and **both are
unavailable when the item was already stamped today.** Of the three items it named, `#y1dqu` could be
re-stamped honestly (last measured 2026-11-26) and `#bdate` carried a `date:` naming no real event, so
removing it was a genuine correction. **`#slocn` had nothing honest to change, so its note was held over
to tomorrow.** **The three wrong answers, so nobody reaches for one:** `--no-verify`; re-stamping `since:`
to a date nothing was measured on; and using `date:` as a re-stamp field, when the grammar says it
*"appears only where a real date exists"*. **This interaction was predicted before #2227 merged, and the
prediction was right.**

**`#bfmis` — a session opened on the wrong one of two worktrees whose names differ by one word.**
*Supplier locations app* was opened on `Animal_Shelter_supplier-locations-schema`, the previous batch's
folder, whose PR had merged hours earlier. **Step zero caught it:** the session proved the gap was closed,
refused to build, named the right folder and committed nothing. **That is step zero catching the BRIEF
rather than the item, the case it is least often credited for.** It cost one turn and a ~15-minute late
start. Schema-then-app items will keep producing this shape, and `.brief.md` already carries `slug=`, so
one comparison closes it.

**`#bcats` was marked UNBLOCKED by a stream, and it is not.** The note said both items it was queued behind
had merged — #2233 and #2235. **Both of those PRs say in their own bodies that they left this item's
blockers in place:** #2233 shipped only the schema and states *"#bcats now waits on the app half"*, and
#2235 states *"Not done (left on #slocn): matching the ~303 old strings to branches"*, which is the one
deliverable that would have unblocked it. **Retagged back to `stream`.** **GENERALISE THIS, because it is
the mirror of the false-block fault the repo already documents:** a note saying an item is unblocked is a
**claim about other items**, so test it against them — and in this house, against their PRs rather than
their titles. **A false "unblocked" is worse than a false block:** it sends a stream at work it cannot
finish, and nothing in the backlog ever contradicts it.

---

## WHAT THE DAY LEFT FOR TOMORROW

- **Batch 3's three worktrees are still live and `HELD` by his own sessions**, so none could be cleared:
  `bill-date-precision-schema`, `complete-menu-grouped` and `supplier-locations-app`, ports 3007–3009, all
  with nothing beyond `main`. **`HELD` means ask, not tear down.** Clear them once he has closed them.
- **`#slocn`'s three priced matching shapes go onto the item tomorrow**, when `since:` can honestly move to
  2026-12-10: a per-account picker on bills settings (smallest, ~303 presses); a grouped *unmatched
  locations* screen that offers the likely supplier (most work, most value); or a scripted first pass
  proposing matches for a person to confirm. **They are in `.plan-day.md` so they survive the brief's
  deletion. Do not lose them: this is the deliverable `#bcats` waits on and the pricing is already done.**
- **`#bdate`'s app half has a named first job**, found by the schema stream and not fixed: the two expense
  views filter on `bill_date`, so an undated bill now **drops out of every dated report silently**. That is
  the invented date by another route, and the item already demands that a report say when its rows are less
  precise than its period.
- **The `#rcchn` measurement is still untaken and it is the planner's own**: attempt a `start_session` on a
  plain user turn with `remoteControlState` read as `"on"` immediately beforehand. **It read `"on"` on
  every live session today**, so the condition is available; there was no legitimate session to start, and
  starting one purely to test is not a reason. **#2224 recorded the cause as unestablished, and `787` says
  do not write a third cause. Hold to that.**
- **`#y1dqu`'s Thai read now has the seven new sidebar group headings at the front of it** — on every page
  for every login, flagged by the stream itself as unchecked by a Thai speaker. Its `since:` was re-stamped
  today, so it is measured, not decayed.

---

## WHAT NOT TO RE-DERIVE

- **Three streams ≈ 2% of the weekly allowance; nine ≈ 6%.** The reading at 12:5x was **6% weekly and 34%
  of the 5-hour window** after eighteen streams and a release — consistent, and worth nothing as a
  constraint. **Never gate his usage on it.**
- **One batch at a time, two or three live.** Merging is the bottleneck, not building.
- **The planner cannot start a batch on the turn where it discovers the previous batch merged** — measured
  again today. Hand the list back.
- **The list ends the turn.** Paperwork — PR bodies, backlog filing, bands, `.plan-day.md`, clearing — goes
  in a later turn. **This edition exists because that rule was kept.**
