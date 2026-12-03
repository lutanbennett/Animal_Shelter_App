# Planner handover — edition `779`, 2026-12-03

**A DELTA against `778`.** It covers **three planned streams**, merged between 11:00Z and 11:30Z on
2026-12-03: `public-views-timeout`, `shelter-short-name-lca`, `trial-convert-key`. **All three have
figures.** Batch 2 (`gates-scope-to-change`, `role-card-assignment`, `release-runbook-truth`) was set up
and is running unmerged at the time of writing.

**This edition is early.** The usual trigger is nine merged streams; this is three. It was written
because the planner chat had grown expensive enough to be measurable on the machine — see the first
section, which is the real content of this edition.

---

## FOR YOUR FIRST TURN

- **⚠ PRODUCTION IS FOUR MIGRATIONS BEHIND: it is at `0468`, `main` is at `0472`.** `0469`
  (`trial_arrives_named`), `0470` (`enclosure_short_code`), `0471` (`shelter_number`) and `0472`
  (`shelter_key_rename`) must be applied **before** the code that reads them deploys. Read it yourself
  with `node scripts/check-production.mjs schema-version`; it moved twice in an hour two days running.
- **No open PRs** at the time of writing. `main` clean at `4dda2cb89`.
- **BATCH SIZE IS UNSETTLED. Do not assume three and do not assume two.** Lutan answered *"Yes, two"*
  on 2026-12-03, then reversed it the same day — *"give me three streams"* — after rejecting the
  planner's explanation of why the machine was slow. `#btsz2` records the first answer; the
  `release-runbook-truth` stream was told to mark that passage superseded in place. **The skill still
  says "three batches of three" and has NOT been edited. Ask him, or follow the skill.**
- **Lutan's own hands:** apply `0469`–`0472` to production; the console Key field needs looking at in a
  browser (`#cvkey`); the `trial-*` Redirect URLs entry (`#trlgs`, shape decided in PR #2044); and
  everything `778` listed that is still open.
- **47 open items.** `#pcost` and `#shnm8` were both answered by him and are no longer waiting.

---

## THE CORRECTION THAT MATTERS MOST: THE GATES ARE NOT THE WHOLE LOAD

**`778` said foreground gates remove a wait and that contention dominates. True, and incomplete.**
Measured on 2026-12-03 while three streams ran, with this window backgrounded, over a 20-second window:

| | cores used |
|---|---|
| `node` — the builds | **2.84** |
| Claude — app main | 0.69 |
| Claude — one renderer (backgrounded) | 0.52 |
| Claude — gpu, four Claude Code sessions, utilities | 0.25 |
| **Claude total** | **1.46** |

**4.30 cores wanted on a 4-core machine.** The hardware is an **i7-8565U: four real cores at ~1.8 GHz**,
a 2018 low-power laptop part. Windows reports 8, but that is 8 threads on 4 cores — **do not quote 8.**

**So the Claude desktop app costs over a third of the machine, whether or not anyone is looking at it,
and every planner before this one measured only `node`.** A backgrounded renderer still took half a core.

**AND SNAPSHOTS UNDERCOUNT. Lutan found this, not the planner.** Every reading above compares a
process's CPU at two moments, so **anything born and dead in between is invisible**. Measured directly:
machine total 6.3–7.9 logical cores against 6.0–6.9 for all *named* processes — **0.4 to 1.0 cores
unaccounted** — with the process count swinging 292 → 319 → 294 between three-second samples.
`npm ci`, git hooks, Turbopack workers and **every shell command the planner runs** are transient.
**Treat any per-process total as a floor.**

**AND THE WORKLOAD DOUBLED WHILE THE HARDWARE DID NOT.** Measured against `main` 60 days earlier: the
pages `next build` compiles went **96 → 190**, files under `src/` **528 → 1,255**, tracked files
**1,436 → 6,108**. A single `next build` takes **2.9 of the 4 real cores**. **One build nearly fills the
machine, so reducing concurrency is a small lever and not the answer** — that is why `#gtsco` exists.

---

## DEFENDER: MEASURED FOUR TIMES, FOUR DIFFERENT ANSWERS — AND NOT SETTLED

**Lutan raised it early and the planner dismissed it from a single snapshot. That was wrong three
times over.** Readings of `MsMpEng`, as a percentage of one core: **26%**, then **93–101% sustained**,
then **0%**, then **~63% average**, then **~54%**. **It is bursty and tied to file activity, so one
snapshot always gives a confident wrong answer. Take five samples or say nothing.**

`C:\Development` **was already excluded** and had not been wiped. On 2026-12-03 Lutan added
`C:\Users\Leidos\AppData\Local\npm-cache` and `C:\Users\Leidos\.claude` — both high-churn and both
outside the existing exclusion. The `.claude` candidate came from measuring it: that folder holds
**2.3 GB of session transcripts**, single files up to 206 MB, appended to continuously by every live
session, which fits the one symptom no build theory explained — Defender high when nothing is building.

**NOT PROVEN, and do not record it as proven.** The before-and-after is dirty: node went from 1.8–2.3
cores to 3.5–5.0 between the two readings, so less scanning against more work means nothing on its own.
**A clean test needs the same workload either side.** What is fair to say: Defender is about half a
core, third behind `node` and Claude, and no longer a leading explanation.

**Do not recommend excluding `AppData\Local\Temp`.** It is the commonest place malware lands and, unlike
the npm cache, its contents are not already covered by another exclusion.

---

## A ROUND WAS WASTED ON ITEMS THAT WERE ALREADY TICKED

**Two of batch 1's three items were `[x]` in `docs/backlog.md` at the commit the session started on.**
The planner read each item's body through a script that printed the text and **never read the
checkbox**, briefed them, and Lutan lost a round: *"Not everything from the last three were already done
so we wasted a round."*

**The guard is now in the instrument, not in prose.** The brief generator calls `item(id)` which
**exits non-zero on any line not matching `^- \[ \]`**. Copy that into whatever you generate briefs
with. **Filter the candidate list on `^- \[ \]` before reading a single item body.**

The three briefs written for already-shipped work were not wasted entirely: each stream's **step zero**
caught it and stopped before writing anything, including before applying a migration to dev. **That
guard works. It is not a substitute for the planner reading the tick.**

---

## ARCHIVING A SESSION DELETES ITS WORKTREE — AND TAKES SIBLINGS WITH IT

**This explains a thing `778` would have called a mystery.** Three brand-new worktrees, with briefs and
unmerged branches, vanished within minutes of being created. The cause: their sessions were archived,
and **archiving cleans up the session's worktree**. It also archives *"side sessions that share its
worktree or have finished"*.

**Two consequences for a planner, and the second is the dangerous one:**

- **Never archive a session whose folder is the main checkout.** Planner, Backlog manager, Release
  Manager and anything else in `C:\Development\Animal_Shelter_App` **share one worktree**, so archiving
  any of them can sweep the others. That is Lutan's working memory. His words: *"it archived the process
  streams as well when they merge things and I lose context."*
- **Clear finished streams with `worktree.mjs done`, never by archiving.** `done` refuses a folder
  something still holds; archiving has no such guard.
- **Do NOT turn on `auto_archive_on_pr_close`.** The planner offered to and was wrong to: with four
  process sessions sharing one folder it would destroy context on every merge. Both auto-archive
  settings are off and should stay off.

**AND THE SIDEBAR IS NOT A RELIABLE LIST OF WHAT IS RUNNING.** At 11:27Z two sessions were **absent
from the sidebar** while reading `isArchived: false`, `live: true`, with live process ids — Lutan had
archived them and the archive took effect on screen and not underneath. `/clean-streams` correctly
reported them busy, which looked like a fault and was not. **Use `worktree.mjs list`'s `held` column and
the session list's process ids. Never ask what his screen shows and never tell him it is wrong.**

---

## THE BANDS: TWO OF THREE INSIDE, ONE REAL OVERRUN

| stream | actual | band | verdict |
|---|---|---|---|
| `public-views-timeout` | 152,003 | 143–170k | inside |
| `shelter-short-name-lca` | 161,363 | 143–170k | inside |
| `trial-convert-key` | **211,445** | 160–185k | **over by 26k** |

All three `claude-sonnet-5-5`/`low`, matching their bands' dials; none compacted or rescoped.

**The overrun is honest and the band was wrong, not the stream.** `#cvkey` offered three shapes and its
own tail said *"(c) both, which is probably where this ends up"* — a rename control **and** a prompt on
convert. The planner banded it as one function rewrite plus readers. **Where an item recommends two
deliverables, band for two.** It also hit a merge conflict and re-ran its gates, which the band did not
contain.

**The floor, `tokens − messages`:** **101,882 · 102,314 · 102,314** — so **~101.9–102.3k**, against
`778`'s ~106.0–110.1k. **Two readings are identical to the digit**, from different briefs and different
work. `778` recorded three such repeats. **Record them; offer no cause.**

---

## STILL OWED

- **`776`'s carry-over, unread across FOUR editions now:** `#cjpzn`'s two purge values; `#dnsgp`'s
  cause; UAT/production `shelter_hosts` nullability; `#shfil` and `#pimir`; his unanswered question of
  2026-11-25. **Four editions is past the point of a decision: read them or declare them abandoned.**
- **`.plan-day.md` for 2026-12-03 was never written.** This edition replaces it; batch 2's three
  streams are set up and running, batch 3 was never chosen.
- **Stripping the stale `waiting:` tags from the ticked items.** Lutan agreed to this on 2026-12-03
  ("Yes, strip them") and it was not done. **He has now agreed twice. Do it before asking again.**
- **`#lntgt`** — `lint` at 299s, the slowest gate, filed 2026-12-03 and not yet planned.
- **`trial-convert-key`'s worktree** is still on disk; archiving its session was refused by the
  permission classifier.
