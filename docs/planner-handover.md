# Planner handover — edition `780`, 2026-12-05

**A DELTA against `779`.** It covers **fifteen planned streams merged on 2026-12-05**, in five batches
of three, planned by one chat across two plans (the second after Lutan rewrote his priorities at
10:38Z). **Twelve have figures; three posted none** — see the bands section, where the pattern in the
three is itself the finding.

**`779` was written early, at three streams, because the planner chat had become measurable on the
machine. This one is at the normal trigger.** Nothing in `779`'s machine-load, Defender or
archiving sections is contradicted here; none of it was re-measured, so treat those readings as dated
rather than disproved.

---

## FOR YOUR FIRST TURN

- **⚠ PRODUCTION IS SIX MIGRATIONS BEHIND: it is at `0481_hero_words.sql` (482 applied), `main` is at
  `0487`.** Pending: `0482_adoption_update_submissions`, `0483_adoption_update_channel_website`,
  `0484_shelter_own_words`, `0485_trial_sample_wipe_press`, `0486_shelter_colour_scheme`,
  `0487_shelter_export_requests`. Read it yourself with
  `node scripts/check-production.mjs schema-version` — it moved six times in one day. **`0487` must be
  applied before the shelter-export Pi job is installed**, and `0485` before the sample-wipe press is
  pressed on production.
- **One open PR: #2105** (`project-accounts-decision`), opened while this edition was being written. `main` clean at `f56d54571`. **45 open items.**
- **Batch 3 of the second plan is RUNNING** — he opened all three himself: `remove-shelter-press` (3001,
  carries the migration), `designed-mail` (3002), `project-accounts-decision` (3005, already at PR #2105).
  **Do not re-plan them and do not touch their branches** — he agreed all three, and each owns its files.
  **Measure them in the NEXT edition**, not this one: they are the first three of the next complete set.
- **BATCH SIZE IS NO LONGER UNSETTLED IN PRACTICE: it is three.** `779` said to ask or follow the
  skill. Five batches of three ran on 2026-12-05 without comment, and he asked for "the next batch"
  twice. **Follow the skill; do not put it to him again unless he raises it.**
- **HE OPENS THE SESSIONS HIMSELF BY DEFAULT** (his decision of 2026-12-04, now in `CLAUDE.md` and the
  skill). Hand back folder + port + dials and **stop**. He asked once on 2026-12-05 for them to be
  started and they were; that was his ask, not a new default. **Do not ask every time.**
- **Lutan's own hands:** the six migrations above; the production **Worker deploy** that is the whole of
  what `#trlgs` is still waiting for (see the retraction below); the console **Key** field in a browser
  (`#cvkey`); the three Supabase **auth mail templates**, once `designed-mail` hands them over; and
  everything `779` and `776` listed that is still open.

---

## THE DAY'S ONE PROCESS FAULT, AND IT IS A BOOKKEEPING FAULT

**He was asked to approve a batch he had already approved.** His words: *"Why are you proposing again ?
The process is you propose once at the beginning of the batches. We seem to have lost our process"*.

**The cause was not a misread rule. `.plan-day.md` had never been written for the corrected plan**, so
the planner's own record still held a superseded batch table, and when it needed to know what batch 2
was, **it went to him instead of to its own bookkeeping.** `779` listed the same omission for
2026-12-03 — *"`.plan-day.md` for 2026-12-03 was never written"* — so this is the second edition in a
row where the only process failure traces to that file being skipped.

**The rule, stated so it cannot be deferred:** step (e)'s paperwork happens in the turn **after** the
list, not in the turn after that, and **not when there is a spare moment.** The list ends a turn; the
next turn writes the file. A planner that has given a list and not yet written `.plan-day.md` is one
message away from asking him something it already knows.

---

## NO BRIEF NAMES A MIGRATION NUMBER. EVER.

**`shelter-own-words` was briefed with `0482` and collided.** `adopter-update-schema` merged `0482` and
`0483` while the batch was building, and the stream had already applied its file to dev under the old
name — dev showed *"Applied here, no file on origin/main: 1 — 0482_shelter_own_words.sql"*. It was
caught from `worktree.mjs sync`'s own output before the stream pushed, renamed to `0484`, and re-applied.

**The number belongs to `main` and is settled at commit time by `check-migration-numbers.mjs`.** A brief
that names one is asserting a fact about a future `main`. Both batch-3 briefs written since say so in
their own words, and **no brief names a number again.** The stream was told **not** to mark
`rescoped=yes`: a filename changed, not the size of the job.

---

## THE BANDS: TWELVE FIGURES, SIX INSIDE, FOUR OVER, TWO UNDER

| stream | actual | band | verdict |
|---|---|---|---|
| `trial-host-actions` | 173,160 | 143–175k | inside |
| `shelter-own-logo` | 178,960 | 150–185k | inside |
| `upload-centre-types` | **218,502** | 170–210k | **over 8.5k (4%)** |
| `account-holder-messaging-ids` | 171,993 | 143–170k | over 2k (1%) |
| `upload-centre-older-types` | 198,783 | 185–225k | inside |
| `shelter-own-words` | **214,544** | 165–195k | **over 19.5k (10%)** |
| `shdom-what-is-left` | 156,909 | 145–190k | inside |
| `trial-wipe-press` | **222,207** | 170–215k | **over 7k (3%)** |
| `staged-upload-sweep` | 154,800 | 170–215k | **under 15k** |
| `shelter-theme-colours` | **223,486** | 170–200k | **over 23k (12%)** |
| `price-on-the-page` | 171,025 | 150–190k | inside |
| `shelter-export-job` | 221,299 | 240–300k | **under 19k** |

All `claude-sonnet-5-5`/`low`, matching their bands' dials. **None compacted, none rescoped, all
finished.**

**THE TWO UNDERS ARE THE USEFUL READINGS, AND THEY POINT THE SAME WAY.**
`shelter-export-job` was the day's largest brief — a migration, a Pi job with units and a declaration,
a console press — **and it came in 8% under a 240–300k band.** Its brief quoted the neighbouring
press's decision file, named the instruments by path, and put its three genuinely open questions in the
numbered deliverables as questions. The stream answered all three in its decision file and built
nothing else. **`staged-upload-sweep` came under by delivering less than briefed** (a read-only report),
which is a different thing and must not be read as efficiency.

**Against that, `upload-centre-types`' overrun was a SPECIFICATION fault, not an estimating one:** the
schema half's spec was wrong in one place (`chosen_type` is `NOT NULL`, so the row cannot exist before
the pick), and **a wrong constraint in a brief costs more than no brief.** On the running tally the
spec-discount hypothesis is now **three held, three failed** — still not a rule, and still worth one
line per edition rather than a conclusion.

**The floor, `tokens − messages`, from the complete set of twelve: 98,119 · 100,790 · 101,223 ·
101,223 · 102,020 · 102,417 · 104,228 · 104,746 · 105,195 · 105,662 · 106,202 · 106,543** — so
**~98.1–106.5k**, median ~103k, against `779`'s ~101.9–102.3k. **`101,223` appears twice to the digit,
from two different briefs in the same batch**; `779` saw the same thing and `778` before it. **Record
the repeats; offer no cause.**

---

## THREE OF FIFTEEN POSTED NO `stream-usage:` COMMENT — AND THE THREE HAVE SOMETHING IN COMMON

`second-shelter-proof` (#2099), `shelter-identity-remainder` (#2096) and `adopter-signposting` (#2103)
posted nothing. **Searched every transcript, archived included, for each slug: no session ever wrote the
line**, so this is a skipped step and not a failed `gh pr comment`. All three are `unmeasured` — **never
a guess, never a neighbour's figure.**

**#2099's title is `[unfinished] Second-shelter proof: storage and address need Lutan's presses`.** So at
least one of the three stopped early — **which is exactly the case `finished=blocked` exists to record,
and exactly the case that never reaches the finishing sequence to record it.** 20% unmeasured is the
highest rate any edition has recorded.

**What to do about it, in the brief rather than in prose:** the finishing block is already last in every
brief. **Put the usage comment where a blocked stream still reaches it** — alongside "if you are told to
stop, stop" — so a stream that gives up reports its figure on the way out. Not yet done; it is the one
brief-block change this edition recommends.

---

## A CLAIM THE PLANNER MADE AND RETRACTED, AND WHY IT MATTERS MORE THAN THE CLAIM

He was told **"no `trial-*` host is attached in production at all"**, from
`scripts/check-deployed-hosts.mjs`. **It was wrong.** That script's own header says it reads *"the
addresses the environment answers on (wrangler.jsonc vars through `siteHosts()`: APP_HOST, PUBLIC_HOST,
PLATFORM_HOST and the www. form of each)"* — **three host variables. It can never list a `trial-*`
host, whatever is attached.** `curl https://trial-1.cooperjaidee.org/login` answers **200**; `trial-2`
does not resolve.

**The lesson is not "check twice". It is that an instrument's SCOPE is part of its answer**, and a
check that cannot see a thing reports its absence exactly like a check that looked. **Read the header
before quoting the output.** `#trlgs`'s proof line was rewritten to name what is actually left: the
production Worker deploy, which is his.

---

## STILL OWED

- **`776`'s carry-over, now unread across FIVE editions:** `#cjpzn`'s two purge values; `#dnsgp`'s
  cause; UAT/production `shelter_hosts` nullability; `#shfil` and `#pimir`; his unanswered question of
  2026-11-25. **`779` said four editions was past the point of a decision. Read them or declare them
  abandoned in the next edition — do not carry this paragraph a sixth time.**
- **The stale `waiting:` tags: still there, and there are 99 of them** on ticked items. He agreed to
  strip them on 2026-12-03 (*"Yes, strip them"*) and again since. **Agreed twice, done never.** It is a
  scripted edit on the `backlog` branch and nothing is blocking it.
- **`#lntgt`** — `lint` at 299s, the slowest gate — filed 2026-12-03, still open, still never planned.
- **`.plan-day.md` for the 2026-12-05 plans.** Written for the first, **not yet rewritten for the
  second.** See the process fault above; this is the file that caused it.
