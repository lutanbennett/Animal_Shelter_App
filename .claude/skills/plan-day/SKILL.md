---
name: plan-day
description: Plan the backlog as three sequential batches of three workstreams, then set up one batch at a time — sync main, read the backlog, order nine items, create the current batch's worktrees, and remember the plan so the next run resumes instead of re-planning. Use when the user asks to plan the day, pick workstreams, start or set up the next batch, or "what should we work on".
---

# Plan the day's workstreams

You are the integrator. Order the backlog into batches that can be built without colliding, set up one
batch at a time, and hand the folders back. Lutan opens one session per workstream himself.

**Nine items, three batches of three, built in order. Only one batch's worktrees exist at a time.**

**THEN A FOURTH BATCH: THREE PAGE CHECKS (#pgchk), STARTED TOGETHER, WITH LUTAN IN EACH.** His decision,
2026-12-29: *"3 batches of streams and then a 4th batch of 3 of these items"*, run *"All three at once"*,
because *"That way I can block out time for reviews rather than having them block work that you can get on
with"*. So **batches 1–3 carry no #pgchk task and never wait on him**; batch 4 takes the next three open
#pgchk tasks in task order and is his booked review time. The UI part of a page check is a conversation
with him in the stream (`docs/page-checks/README.md`, "The UI part needs Lutan"): its brief makes that a
numbered deliverable, names it under WHAT GOES TO LUTAN, and stops without ticking if he is not there.
**A review builds nothing** (Lutan, 2026-12-31): the changes he agrees to go on the shared item `#pgfx5`,
grouped by what they touch, with his yes to the full list, so the brief says no app code and the band has no
building in it (the older 260–330k band priced the building). **After each batch 4, the open `#pgfx5` tasks (never `t999`, the standing task)
go into the next plan as ONE stream**, one of its nine; a `#pgfx5` task needing a migration is that batch's
one migration. This replaces the 2026-12-28 rule of one #pgchk task in every batch. Standing until he says
stop.

## THE ONE RULE: THE LIST COMES FIRST

**Lutan, 2026-11-08, after asking three times in one day where his plan was:** *"You haven't given me the
batch 2 list yet - why are we having so many issues with the process"*, and the answer he accepted:
**the planner had been satisfying this document instead of delivering to him.**

**So the FIRST thing in your reply — before actuals, findings, bands or prose — is the list he copies
from: per stream, the folder, the port, and the model and effort to set.** It reads each `.port` and each
brief's first line, so nothing is quoted from memory. Never write "the list is above": give it again.

**IT IS A HARD SEQUENCE OF TOOL CALLS, NOT A RULE ABOUT YOUR PROSE** — broken three times in four plans
by planners who read it, agreed with it, and did the reading first anyway (`reference.md` §1). **Steps 0
and 1 of this file happen first as written** (resume-or-plan, then the sync); the sequence governs
everything after them, and is lettered so it cannot be confused with this file's own numbered steps:

- **(a0)** **THE BATCH HAS BEEN AGREED IN THIS CONVERSATION, IN AN ANSWER TO A QUESTION NAMING THESE
  ITEMS — OR NOTHING IS CREATED.** His instruction, 2026-11-18: *"We seem to have missed agreeing to the
  daily plan and you didn't provide the links when they were created to the streams."* **A quoted
  agreement from an earlier plan agrees to THAT plan's items, not to today's** — `.plan-day.md` is the
  planner's note to itself and he cannot see it, so a line in it saying he agreed is not an agreement.
  **Where the answer is already in his latest message** ("set up batch 2", "yes, all three"), that IS
  the agreement and you do not ask twice. Otherwise step 6's single `AskUserQuestion` comes first, and
  (a) waits for it.
- **(a)** `worktree.mjs new` for every stream in the batch.
- **(b)** Every `.brief.md` written. **If writing a brief shows a stream needs a migration the question did not say it needs** (a SQL function counts), **stop: do not queue it behind another and do not write "Lutan chose".** Swap it out or put it back to him. His approval covers only what the plan SAID (2026-12-17).
- **(c)** `node scripts/worktree.mjs streams`, **the moment the last brief is written and before any
  other tool call.**
- **(d)** **THE LIST — AND THEN END YOUR TURN. THE LIST IS A TURN BOUNDARY, NOT A PARAGRAPH
  POSITION.** Folder, port, dials, **and a clickable session link for every stream whose session is
  already open**, read from `mcp__ccd_session_mgmt__list_sessions` and written as `[slug](#local_…)`.
  **A path is not a link and he has to hunt for the folder.** At setup there is usually no session yet:
  say so in one line. **HE OPENS THEM HIMSELF BY DEFAULT — that is the normal case, and the list is
  exactly what he needs for it — so hand it back and STOP. Do not ask every time.** Give the links the
  moment he says he has opened them (step 8). **Only if he asks you to start them** do you start one
  session per stream with the dials set, and then give the links in that same reply.
  **THE LIST IS THE LAST THING YOU DO THIS TURN. STOP AFTER IT.** Not one more tool call — no
  measurement, no `.plan-day.md`, no clearing, no backlog page, no reading a PR body. **"First in
  your reply" is NOT ENOUGH: a list at the top of your text still waits behind (e). So the boundary
  is the turn, which cannot be satisfied halfway** (`reference.md` §1, 2026-12-01).
- **(e)** **IN A LATER TURN, NEVER THE ONE THAT CARRIED THE LIST** — his next message, or the turn
  the app continues you on. **If you find yourself reaching for any of this before the list has gone,
  you have already broken (d):** the PR bodies, the backlog filing, the bands, `.plan-day.md`, **and clearing
  the finished worktrees of the batch that just merged** (**first, one read per merged PR: does it carry a `stream-usage:` comment? A missing one means read that session's transcript with `search_session_transcripts`/`list_events` BEFORE its worktree is cleared, or record it as already gone; it is part of this step, never a reason to clear or measure earlier**, `docs/decisions/2026-11-17-usage-comment-check-before-clearing.md`) — and, **on the day's FIRST batch only, the
  measurement of the previous day's streams** (step 3).

**BETWEEN THE SYNC AND (a), THE ONLY READS ALLOWED ARE THREE CHEAP FACTS:** has the current batch merged
(`gh pr list --state open`, and `--state all --head claude/<slug>` per slug); is the migration slot free;
and does a brief you are about to write need to QUOTE a merged PR, in which case **name that one PR and
read only it.** Nothing else. **A PR body you read "while you are there" is paperwork, and it goes after
the list.**

**AND CLEARING LAST BATCH'S WORKTREES IS NOT ONE OF THE THREE — IT GOES IN (e), AFTER THE LIST. HIS
INSTRUCTION, 2026-11-11:** *"Can you change the skill instruction to put removing streams after setup of
streams please"*, asked while he was waiting for the list. **A leftover costs nothing by existing; his
list costs him the wait**, and one `worktree.mjs done` can spend minutes deleting `node_modules` while
`worktree.mjs new` waits behind it. **Reading `list` before (a) is allowed and expected; acting on it is
not** (`reference.md` §1).

**Cut from 2,176 lines on his instruction, 2026-11-08.** Evidence, incidents and superseded trials live in
**`reference.md`**; the verbatim brief blocks in **`brief-blocks.md`**. **Cite them; do not copy them back
in here. If you add to this file, something else comes out.**

## "RUN THE DAY" — the per-day switch that chains the three batches

**His decision, 2026-12-09, asked directly after a day where he had to say "set up the streams" and
"start the streams" six times:** *"can we have this as an option in the rule that I can turn on or off
… sometimes I still want to have breaks between the batches to work on other stuff"*, and, asked
whether it should be a saved setting or a phrase: **"Per-day phrase."**

**THE DEFAULT IS UNCHANGED. He starts the sessions himself unless he says the phrase.** The switch is
on only for the day he says it on, and **nothing carries it to the next day** — a saved "on" is how a
batch starts while he is in the middle of something else, which is the thing he asked to avoid.

- **The phrase is "run the day"**, said when he triggers the plan (or at any batch boundary). Chosen
  because it is hard to say by accident. **Treat nothing else as the switch** — not "start the
  streams", which starts THIS batch only, exactly as it always has.
- **What it turns on:** after step 6's agreement, set up batch 1, start its three sessions with the
  dials set, hand back the list with links — **and then, on each later wake, carry the chain yourself**:
  read the batch's PRs, nudge any stream sitting green-but-unmerged, and **when the batch has merged,
  set up AND start the next batch** without handing back and waiting. Then batch 3, then stop and
  report.
- **What wakes you is a side-sessions event**: the app continues you once every session you started has
  ended a turn. **That is the whole mechanism, and it is reliable but not instant** — it fired every
  time across nine streams on 2026-12-08/09.
- **He can stop it mid-flight, and these are the words to honour:** *"pause after this batch"* — hand
  back the next list instead of starting it; *"stop the chain"* — stop at once and say where things
  stand. **A decision that is genuinely his still pauses the chain**, as it always did; that is his own
  rule and the switch does not override it.
- **RECORD THE MODE IN `.plan-day.md`** (step 7). A fresh chat resuming mid-day reads that file and
  nothing else; without the line it falls back to the default and the chain silently stops, which is
  the regression shape he has complained about before.
- **A START CAN BE REFUSED, AND THE REFUSAL SAYS WHY: QUOTE ITS TEXT, ADD NO THEORY** (history: `reference.md`, "six attempts"; `#rcchn`).
  Seen 2026-12-20: refused twice while he was *"working over Remote Control"*, then accepted when he asked again minutes later;
  also refused on some turns the app began, so after a batch merges expect to need his word. **When he says the phrase, TELL HIM WHICH MODE IS IN FORCE then, never at the
  first refusal.** If a start is refused, say so in one line, never report it as started, and record it
  in `.plan-day.md`. **Degraded mode is sequencing-only:** set up and hand back each next batch
  unprompted (no session start needed); **nothing wakes you**, so he says when a batch has merged. **HIS STANDING OBJECTION (2026-12-09): "we will revert to just running them one batch at a
  time with remote on so I can at least monitor progress" — the reason is VISIBILITY, not the refusals.
  Never push the chain at him because the refusals are fixed.**
- **Three limits to state to him rather than paper over.** You cannot poll CI, so a green PR merges at
  your next wake rather than the instant it goes green (a minute or two in practice). A session that
  dies **without ending a turn** wakes nobody — so **on every wake, re-read the PR state, and if
  nothing has moved across two consecutive wakes, say so** rather than looking busy. And the chain
  still never starts a tenth stream: nine is a target, not a quota.

**ONE SKILL, ONE SWITCH — do not split this into a second skill** (argued down 2026-12-09: two copies drift; this repo paid for that with the stale `.local/gen-backlog.mjs` and with merge-on-green).

## "RUN OUTCOME X" — the chain, aimed at an outcome instead of nine stories

**His decision, 2027-01-02**, asked whether he could give an outcome and only answer questions: *"Yes, add it to the skill"*. It is **"run the day" with a finish line**: same chain, same limits, same stop words (*"pause after this batch"*, *"stop the chain"*), same one-day life, recorded in `.plan-day.md` as `Mode: outcome ("<X>", <when>)`. **The phrase is "run outcome" followed by the outcome**; nothing else switches it on.

1. **Write the outcome's "done when"** (provable, not a task list; plan 44's four in `.plan-day.md` are the shape) **and the stories and tasks that are its route**, each checked against `origin/main` first. **One `AskUserQuestion`: the "done when" and the batches, presented as "what will be true after".** That answer is the agreement (a0). Nothing is filed to the backlog without his yes to the exact words.
2. **Run the batches as the chain does**: set up, start, read the PRs on each wake, set up and start the next. Briefs lead with the outcome and its proof. Epic order, one migration per batch and gates-once still hold; the outcome picks the stories, it does not lift a rule.
3. **At each batch boundary, check the "done when" against what merged.** Met: stop and report it with the proof. Not met: the next batch is what is still missing. **A missing step he did not agree to goes back to him** (approval covers what the plan said).
4. **Still his, and the chain pauses for it:** a genuine decision (one short question with options and a recommendation), a backlog write, his hands (the production Worker deploy, live data changes, a production read a stream cannot sign in for), and batch 4 when a page check is in the route. A refused start degrades exactly as under "run the day".

## HIS DECISIONS — SETTLED, DO NOT RE-OPEN OR PUT TO HIM AGAIN

- **HE OPENS THE SESSIONS HIMSELF BY DEFAULT; THE PLANNER STARTS THEM ONLY WHEN ASKED.** Create the
  worktree and brief, hand back folder + port + dials, and **stop** — that is the whole of the normal
  case. His instruction, 2026-12-04: *"I want the option to either ask you to start them or start them
  myself"*, and then, settling which way round: *"The default should be start them myself unless you are
  asked."* **So do not ask every time, and never start them unprompted.** When he does ask, start one
  session per stream with the dials already set, and do not quote a rule back at him. (What stood here —
  *"do not start sessions"*, as a decision of 2026-11-03 — **he says was never a decision**, and planners
  had been starting them for him regardless. **The ban was wrong; the default is not.**) **AND SINCE
  2026-12-09 HE CAN TURN THE WHOLE DAY INTO A CHAIN BY SAYING SO — see "RUN THE DAY" below. That is a
  switch he throws per day, not a change to this default.**
- **PRIORITY IS THE EPIC: TAKE THE BATCH FROM THE TOP EPIC AND WORK DOWN IT. EVERY STORY YOU SKIP, YOU
  EXPLAIN.** Lutan, 2026-12-12: *"the customer will say epic x is their priority and the planner and I
  work through the epic as the priority, rather than ticking and sequencing every user story"*. Nobody
  ranks stories. **Sequence inside an epic is decided by him and you** (*"that is a sequencing decision
  between myself and the planner"*): a file collision, a migration slot or a stream in flight is a
  legitimate reason a story cannot run now, **but you say which story and why, and agree it with him;
  never quietly re-order** (2026-12-10, *"sequencing is a legitimate reason that should trigger me to
  reprioritise"*; `docs/decisions/2026-12-10-menu-coverage-claim-corrected.md`). The one exception is
  his bring-forward (step 4).
- **Keep recommending `low`.** Band at `low`; state the +25% adjusted figure beside it when he sets
  `medium`. The dials are his and a `medium` he sets is a choice, not a deviation to flag. (2026-11-08.)
- **Never block his paid usage.** Warn, advise, forecast; never gate, never refuse to start, never put a
  numeric stop threshold in a brief. (2026-10-14: *"it's actually unethical for you to block the usage I
  paid for."*) **Convert before forecasting: three streams ≈ 2% of the weekly allowance, nine ≈ 6%.**
- **Never nine worktrees.** Two or three live, because merging is the bottleneck.
- **Stick to the agreed plan** — no re-checking the next batch against the backlog; a change comes from
  him (2026-11-11). **Step 0 carries it in full, including the two things it does not remove.**
- **`test-plan` is advisory, permanently** (2026-10-20), and **every PR merges on green with no approval
  round-trip**, feature PRs included. Both are in `CLAUDE.md` in full; neither is a decision he owes.
- **All analysis is by CARD, never by role.** Roles are a transient grouping and will be rebuilt. Before
  you write any band, brief or finding: would this sentence still be true after the card assignments are
  rebuilt? If not, name the card instead. (2026-10-28, said twice in one day.)
- **The handover is a DELTA**, target ~150 lines, and covers only `docs/planner-handover.md` and
  `docs/release-handover.md`. (2026-10-20.)

## 0. Resume, or plan from scratch?

Read `C:/Development/Animal_Shelter_App/.plan-day.md`. **Do NOT read `docs/planner-handover.md` yet**: the checkout is behind until step 1's pull (2026-12-09).

**If it holds a batch not yet set up, resume — do not re-plan.** Do step 1, then check the current batch
has actually landed (if streams are still open, name them and ask), and go to step 2.

**STICK TO THE AGREED PLAN. DO NOT RE-CHECK THE NEXT BATCH AGAINST THE BACKLOG AT THE END OF EACH
BATCH.** Lutan, 2026-11-11: *"I will request a change to the daily plan if it's required otherwise you
stick to the daily plan"*, and *"So no rechecking at the end of each batch"*. **A change to the day's nine
comes from him.**

**Two things this does NOT remove.** **(1) Checking the current batch actually MERGED** — that is not a
re-check of the plan, it is what stops six worktrees being live at once. **(2) Every brief's STEP ZERO**,
which is why dropping the re-check is safe: the stream proves the gap is still there and stops if it has
already shipped. The re-check was a dearer copy of that guard, paid for in his waiting rather than in a
stream's turn.

**BUT A SAVED PLAN IS NOT AN AGREED PLAN. If a DIFFERENT conversation wrote `.plan-day.md`, present the
batch before you set it up** — he cannot see that file, so to him nothing was ever proposed. This cost
him two interruptions and an apology on 2026-11-08, when two resumes in a row set up batches he had never
been shown. A resume by the same conversation that planned it may go straight to step 2.

**Re-plan from scratch ONLY when he asks, or when the saved items are all closed.** "The backlog has
moved under the plan" is no longer a reason — that is the re-check he removed on 2026-11-11.

## 1. Sync `main`

Must be on `main` and clean; if not, stop and report — he decides. Then:

```
node C:/Development/Animal_Shelter_App/scripts/guard-deploy-in-flight.mjs      # FIRST: non-zero = do not move main (a deploy or build is running, or it cannot tell)
git -C C:/Development/Animal_Shelter_App checkout main
git -C C:/Development/Animal_Shelter_App pull
git -C C:/Development/Animal_Shelter_App merge backlog
node C:/Development/Animal_Shelter_App/scripts/check-backlog-sections.mjs   # stop here if it fails
git -C C:/Development/Animal_Shelter_App push
git -C C:/Development/Animal_Shelter_Backlog merge --ff-only main
git -C C:/Development/Animal_Shelter_Backlog push
node C:/Development/Animal_Shelter_App/scripts/guarded-install.mjs          # npm ci; refuses while a build holds the checkout
node C:/Development/Animal_Shelter_App/scripts/worktree.mjs clean           # prunes Turbopack cache over 3 GB
node C:/Development/Animal_Shelter_App/scripts/check-planner-preflight.mjs  # what can this session REACH?
node C:/Development/Animal_Shelter_App/scripts/check-release-handover.mjs   # advisory: exits 0; if it says STALE, tell Lutan the release manager owes an edition
node C:/Development/Animal_Shelter_App/scripts/check-handover-fresh.mjs     # advisory: STALE/UNKNOWN = your planner handover is not origin/main's
```
**In a fresh chat read `docs/planner-handover.md` NOW, after the pull** (step 0 until 2026-12-09: every read was stale).

**`git merge backlog` conflicts most days and that is normal** — one item per long line, reworded on both
sides. **Resolve it item by item, taking each from its NEWER side, and guard that nothing is lost.** Do
not assume `main` is newer: on 2026-11-08 two items were newer on `main` and one was newer on `backlog`,
because the planner had filed his answer there that morning. Compare the two texts, keep the one carrying
the later content, and have your script exit non-zero if an anchor is missing.

**Preflight last:** say what you cannot reach; **never ask him to check what you have merely lost the ability to read** (`reference.md` §2).

## 2. Set up — the current batch only

**Read `node scripts/worktree.mjs list` for `held` and `ahead` first:** a held folder, or a branch ahead
with no PR, is not a slot to reuse. **Read it, and remove nothing yet** — clearing a merged batch's
leftovers is (e), after the list. Then per stream, in sequence:

1. `node C:/Development/Animal_Shelter_App/scripts/worktree.mjs new <slug>`
2. Write `C:/Development/Animal_Shelter_<slug>/.brief.md` (gitignored) — **the blocks every brief carries
   are in `brief-blocks.md`; assemble from there rather than retyping.** Add the task half: the item
   verbatim, **a first line `<!-- stream: slug=<slug> port=<port> model=<model> effort=<effort> band=<lo-hi>k@<model>/<effort> migration=<none|n> -->` (`worktree.mjs streams` reads it; the band carries the dials it was measured on, e.g. `band=120-160k@sonnet-5-5/low`, so a figure from other dials is visibly not that band's)**, the branch, the port, which half of a schema-first item this is, the numbered deliverables,
   what the stream does NOT own and who owns it this batch, and the banding note. Block I's **finish
   order** (test deploy before the PR, CI watched by a background `gh run watch`, merge last) rides with it.
3. Then steps 3 and 4 of the hard sequence above. **The list ends the turn. He opens the sessions
   himself by default; start them only if he asks you to** — see (d).

### Writing a brief: the five rules that earn their space

- **Write your own evidence in, with its source and its timestamp.** A stream that starts from facts does
  not spend its turns re-deriving them. State evidence AS evidence so it can be tested.
- **Never convert an item's open question into a finding, and write your own open questions in AS
  questions — in the NUMBERED DELIVERABLES, never in step zero.** A question in step zero is context, and
  context is not reported on. *"A brief that says what the planner has not established gets corrected;
  one that asserts gets obeyed."*
- **READ THE DIRECTORY BEFORE YOU NAME A FILE.** On 2026-11-12 four briefs told a stream to edit
  `src/lib/manual/th.ts`, which **does not exist** — the manual is English-only — and the planner wrote
  it four times without once running `ls`. **No stream obeyed it**, because each read the directory at
  step zero. **That is the step-zero instrument catching the BRIEF rather than the item, and one `ls`
  would have settled it.**
- **Open anything you assert, price or forbid**, and prefer the narrowest prohibition. A folder name is
  not a manifest and a `grep -l` is not a definition. Where a ban might be too wide, add: *"if a numbered
  deliverable genuinely needs a file I have forbidden, do it and say so in your PR."*
- **Name the instruments, not just the rules** — the helper, script, fixture or decision file that
  already does the job, by path. The rules say how to behave; the instruments say what not to rebuild.
- **Every brief needs a hard deliverable boundary**, and every conditional permission needs its expiry
  written in: *"…and when that blocker clears, this fallback is void: finish the work."*

**A mitigation you write into a brief is a HYPOTHESIS. Check next round whether it FIRED, and write down
which way it went.** Never write the fix up as settled in the same breath as finding the fault.

## 3. Measure the previous day's streams — ONCE A DAY, after batch 1 is set up

**His decision, 2026-11-11:** *"can we save measuring the streams for the end of batch 3 … I'm thinking
measurement should occur at the beginning of the day for the previous days streams. That way we always
have a complete set"*, and on where it sits: *"it's step is after we agree the days plan and setup batch
1"*.

**So measurement happens EXACTLY ONCE A DAY, and this is its slot:** the day's plan is agreed, batch 1's
worktrees and briefs exist, the list has gone to him — **and then** you read the **complete set of the
previous day's streams**, all nine of them together.

- **DO NOT measure per batch.** On a resume that sets up batch 2 or batch 3, **skip this step
  entirely.** There is nothing to read: yesterday's set was read this morning and today's streams are
  not finished.
- **You always get a complete set, which is the point.** Three batches of three measured piecemeal gave
  a planner three partial pictures and a floor re-derived three times; nine read together give one.
- **IT IS SAFE TO WAIT, AND HERE IS WHY — the figures cannot expire.** Each stream posts one
  `stream-usage:` comment on its own PR immediately before merging, and `gh pr view <n> --json comments`
  reads it from a merged PR whose branch and worktree are long gone. **Proven 2026-11-11:** batch 1's
  three were read after their worktrees had been cleared. **This is the whole reason his ordering works**
  — contrast the live reading, where an archived session reports `unavailable` and the figure is lost
  for good (`reference.md` §7).
- **ONE CONSEQUENCE, STATED RATHER THAN GLOSSED: the day's FIRST batch is banded before you have
  yesterday's figures.** Its bands come from the handover instead. Batches 2 and 3 are banded at their
  own setup, by which time you have read the complete set, so **only batch 1 lags.** Measuring earlier
  would fix that and would be paperwork ahead of his list, which is the trade he made.

**Then, in the same step: what is already in flight.** `node scripts/worktree.mjs list`, then
`gh pr list --state open` and **name every open PR this session did not open** (a Dependabot bump above all — no stream owns it, so nothing else will look;
`CLAUDE.md` says whether it is merged or read first).

- **Read the `state` column before believing the `ahead` column.** A squash-merged branch stays ahead for
  ever and its deleted origin branch makes every commit read as unpushed. `list` says
  `squash-merged (PR #n)` when that is what it is, and `UNMERGED WORK` when more was built after the
  merge — which is **never** a candidate to clear.
- **`free` / `0 ahead` / `nothing beyond main` is a SNAPSHOT, not a verdict.** Settle it with
  `gh pr list --state all --head claude/<slug>`: **no PR ever** is a stream that never started (or
  unsubmitted work, if ahead), which is a different thing from a merged PR. Never widen a destructive
  step past what he named.

**Actuals come from the PR, not a live process** — see the durability note above. **The floor is
`tokens − messages`, re-derived ONCE A DAY from the complete set and never carried forward.** Nine
figures read together is a better floor than three sets of three. Release-manager and handover PRs post
none.

**Four ways a figure is NOT a band reading — record it, mark it, keep it out:** `finished=blocked`;
`compacted=yes` or a floor-sized `messages` on a long session (the window was reset, so the figure is a
remainder); `rescoped=yes` (you corrected the brief mid-flight); and a dead process with no comment,
which is `unmeasured`, never a guess and never a neighbour's figure.

**Read every merged PR body for findings outside its deliverable list. A stream can report; only you can
file.** That is where the next batch's best stream comes from. Fallback live reading, and the
`session_id` trap that silently returns your own window: `reference.md`.

## 4. Read the backlog

**`docs/backlog.md`, open items only, starting at the TOP EPIC** (the `## ` headings; their order is the
priority). **Inside an epic the order is sequence, not importance, and it does not carry a blocker: read
each story's tasks in `docs/backlog-tasks.json`** — `text`, `detail`, `state`, `by`, `blockedBy`. Other
sessions report a blocker there and leave the story where it is. Go on to the next epic only when the
one above has nothing more that can run, and say why for each story left.

**Bring-forward, the ONLY way past the epic order:** Lutan asking, in words, at plan-day, for a specific
story or bug (*"that is a specific request I will make at the plan day stage"*, 2026-12-12). No document,
standing instruction, urgency of your own judging or stream already in those files counts. It is a
request, not a reordering: move nothing in the backlog, and record it (steps 6 and 7).

Per candidate:

- **Read the WHOLE item, tail included.** Answers, `SUPERSEDED` notes and *still open* lines are
  **appended**, not inserted. `sed -n '<n>p' docs/backlog.md | tail -c 900`.
- **Already done? Check this first and trust it over the item's prose.** `ls docs/decisions/ | grep -i
  <subject>`, `git log -S "<a distinctive symbol>"`, and for any "done" claim
  `git log -1 --name-only`. **A merged PR is not proof its item is closed** — read the commit. Ask
  whether the behaviour the item describes can still happen, not whether the code it names still exists.
- **After every batch, re-read the TITLE of every item a stream touched, alone**, and ask whether it
  still says what is open. A stale title is worse than an open one, because nobody re-reads a ticked
  item. Run `node scripts/check-stale-titles.mjs`: it lists `PROOF OWED:` items (built; a person's proof left, so neither buildable nor done) and stale titles. It lists, never decides.
- **A count, a conclusion or a prior pass has a CLOCK on it.** Ask which database a count came from, what
  method counted it, and what had been read when a conclusion was written. *"Nothing to build"* and
  *"X is ruled out"* are findings with a date, not facts — and ruling out one mechanism is not ruling out
  a cause.
- **Check the EPIC, the ITEM and the TICK.** `check-backlog-sections.mjs` tests position only and
  will never catch a wrong epic. Does the tick cover everything the item claimed?
- **A hold is a RULE, not a list.** Test every candidate against the hold's reason, not its membership.
- Note who does it (Claude-buildable or his hands), whether it is blocked, its area, whether it needs
  schema, what it depends on, and its size.

## 5. Choose

1. **A story he brought forward, then the top epic, worked down.** The rules below say why a story cannot
   run now; they never licence a silent swap. Name each one skipped and why.
2. **Disjoint within a batch; overlap across batches is fine.** Two streams that collide are one stream.
   **Files are not the only axis — the shared dev database and the check suite are the other.** Ask: does
   any stream here change what another's checks READ? If the other merely has to ignore a red, say so in
   its brief; if its deliverable IS the measurement, move one. **Intersect the actual file lists before
   moving anything** — a shared directory is not a collision, a shared file is.
3. **State a migration expectation; never present it as a reservation.** The number is settled at COMMIT time by
   `check-migration-numbers.mjs`; CI failed two sibling migration PRs on 2026-11-25, so **UNDER NO CIRCUMSTANCES more than one migration-carrying stream in a batch: no exceptions, no queueing, not even with his agreement to a plan that did not say so** (Lutan, 2026-12-17: *"ONLY ever have one migration per batch"*; `worktree.mjs streams` exits 1 and prints MORE THAN ONE MIGRATION when two briefs carry one); a planner does not own the slot (sessions outside the plan take
   numbers, and a `migration=none` stream took `0364` the same day). Exactly one migration-carrying stream per batch, at most, and
   where an open question of his could need schema, write the brief as "expected none, may need one".
4. **Schema-first items span adjacent batches** — schema in batch N, app in N+1, never together.
   **The exception is structural: a NEW CARD cannot be split**, because `check-cards-count` asserts an
   exact count from `cards.ts` and `check-card-grants` proves the database against it, so both halves
   must land in one change. A card item is one stream carrying its own migration.
5. **Dependencies flow forwards.**
6. **Mix sizes** where the epic's sequence allows it; never reach past a story for a quick win.
7. **Nine is a target, not a quota.** Plan fewer and say why rather than padding with his own hands.
8. **Fold small items into one stream, but only items the order already reaches and work of the SAME KIND** — every stream pays a floor.
   Process docs beside code get their own PR, even a one-paragraph one. **Also fold an item whose
   correctness depends on what a neighbour changes:** would its deliverable still be right if the
   neighbour merged first?
9. **While the model runs on the development PC, a local model and a sibling's build cannot share it** (contention, not
   a ban: it lapses when the model moves to another device). Ask **"is the measurement the deliverable?"**, not "does it
   touch a model?". Yes: a quiet slot of its own, outside the three. No (a brief try): plan it in the batch, and its
   brief defers the model run until the siblings' builds are done. (`reference.md` §8.)

**When an instruction of his is absolute, brief the whole job as ONE stream. Do not slice it and do not
offer him an order** — offering a choice feels like deference and reads as delay. And **measure a job
before pricing it as a programme**: an hour of reading has twice turned three planned batches into one PR.

## 6. Present

**Before ANY list, table, batch or handover line names Lutan** (including **Not today**): run
`node scripts/check-backlog-waiting.mjs --proofs` (add `#id`s to narrow it). It prints, never runs. Each item
under **RUN IT**: run or look at it and say what it showed; if it is already done, it is not his: close it.
Items under **NOT A COMMAND** are read out, never run, never reported as a failed check. A line under **ONLY WHERE YOU CAN REACH** you cannot reach, or **ONLY A PERSON**, is named as his with its proof quoted, never reported as checked. (`reference.md` 5b.)

Three tables, one per batch: `#`, slug, the item's bold title, area, migration yes/no, **model and
effort** (never blank — name the default), the band, and one line on why now. A line per batch saying
what makes it a batch. Under them: *token figures are context-window size, a measure of scale, not a
bill.* Then **Not today** — his own hands, and anything blocked or skipped with the reason. Name the epic
the plan is working, and mark any story **brought forward at his request**.

Then **one** `AskUserQuestion`. **Confirming a batch is SINGLE-select — "all three" or "I want a swap".**
(reference.md 5b.) Bundle any decision he owes into the same question.

## 7. Save the plan

Write `C:/Development/Animal_Shelter_App/.plan-day.md` (gitignored, and it stays that way).

**To overwrite it: Write to your scratchpad, then `cat <scratch> > .plan-day.md`.** Amend with a node
script run by path, `out.split(from).join(to)` — **never `replace()`**, which reads `$` specially —
**with a guard that exits non-zero when an anchor is missing**, and normalise `\r\n` first. Why each of
those, and the line-ending trap: `reference.md` §6.

**Its FIRST line after the title says the mode: `Mode: chained ("run the day", <when he said it>)` or `Mode: he starts each batch`.** A fresh chat resuming mid-day reads this file and nothing else, so the mode has to be in it.

It holds the date, and per batch a status (`pending` / `set up <when>` / `merged`) with each item's slug,
title, area, migration flag and one-line why, plus any dependency that fixed the ordering. **A
bring-forward is written as `Brought forward: <story>, asked by Lutan <date>`**; without that line it
looks like drift a week later. Keep statuses
current. Keep a `slug | model | effort | scale | estimated | actual` table, and record the dials the
stream **actually ran on**, never what you recommended.

**Two counters.** `Streams set up in this plan: <n> of <total>` is the plan's progress, added **at
setup, once each**, however often the batch is re-planned. `Streams merged since handover <slug>:
<n> of 9 (<date>)` is the distance to the next edition. **A handover is written every NINE merged stream
PRs since the previous one — across batches, plans and chats (Lutan, 2026-11-18); a plan finishing is no
trigger.** One stream, one PR, one count, even with two PRs; ~~an unplanned stream that shipped a PR counts
in~~ **SUPERSEDED 2026-11-20 (Lutan: "no it's 9 streams that you plan, anything outside of your plan does not count"): only a stream a plan created counts, however much an unplanned one shipped (the old clause gave two wrong counts in one turn)**; a stream counts even if `unmeasured` or `rescoped=yes` (counting is not a band reading). A release's
own two PRs, the handover's PR, bot PRs and unmerged branches do not. A fresh chat recovers the count
from the latest handover's "Streams covered" list: merged PRs of **planned** streams since then (`gh pr list` cannot tell planned from unplanned, so read the handover's covered list).

**Count interruptions as a cost of the BRIEF, not the stream**, and record them here. A batch that cost
an unplanned interruption is a briefing defect even when every check is green.

## 8. Finish

Once the current batch has MERGED, **set up the next batch without asking him** — he triggers the plan and you sequence its batches (2026-11-11); *never nine worktrees* is a reason to wait for the merge, never a reason to ask permission. **What ends a turn is handing the list back, not a request for a go-ahead.** (The one case that does re-present: a FRESH conversation resuming a plan it did not write presents the batch first, because to him nothing was ever proposed — the 2026-11-08 incident. Resuming ≠ asking.) Tell him in one line that running `/plan-day` again sets up the next batch — **unless he said "run the day", in which case you try to start the next batch's sessions too (it may be refused: see that section)** (see that section above). (The
list itself is step 4 of the hard sequence above; this is the third place it used to be restated, and
restating it three times is what let the sequence be broken.)

**THEN, THE MOMENT HE SAYS THE SESSIONS ARE OPEN — OR ON ANY LATER TURN WHERE THEY ARE — GIVE HIM A
CLICKABLE LINK PER STREAM.** `mcp__ccd_session_mgmt__list_sessions` returns a `local_…` `sessionId`
against each worktree's `cwd`; link it as `[slug](#local_…)`. **It is one tool call and it is the
difference between a list he reads and a list he can use.** **And it corrects a reading fault at the
same time:** `worktree.mjs list` saying `free` and `gh pr list` saying no PR means *nothing has
happened yet*, **not that he never started them** — on 2026-11-18 a planner reported three streams as
*"never started"* minutes after he had opened all three. The columns were right; the verdict was not.

**When the merged-stream count reaches nine:** offer to update `docs/planner-handover.md` now, in this chat,
while the context exists; then he starts a fresh chat. Reset the counter once it is written.

**Every edition opens with the standing line** (no template; copy it from the last edition) under the title: `> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs`. **The handover is not written until its PR is MERGED.** On 2026-11-08 edition `708` was written, pushed
and never PR'd, so `main` read the previous edition for a day. Its test plan is part of it. It merges on
green like everything else. **Write it when the count reaches nine, and list the streams it covers.**

**THE FIGURES LAG, PER STREAM.** Measurement is once a day (step 3), so a stream that merged after the
last reading has no figure yet. In each edition **name the streams it covers and say which have figures
and which are read next morning**, so a missing figure is not read as a lost one.

## Bands — provisional, revise from the actuals

**He pays in turns, not tokens.** These measure **scale**, and they cannot see the planner's own cost at
all. **Band by what the stream must FIND OUT, never by the size of the surface it touches.** Give a band,
never a figure.

| scale | band |
|---|---|
| Floor, before any work | **~110.0–111.4k, measured 2026-12-19 (sixteen streams; 104.1–112.9k the day before; ~87.2–91.6k on 2026-11-21)** — exact repeats recur across days, briefs, dials, schema and app work: record the range and the repeats, **offer no cause**; re-measure, never carry forward |
| **Ordinary well-briefed stream — the default** | **146–175k** |
| Quick win (1–3 files, answer already on the item) | 180–230k (2026-12-19: raised from 150–200k; five readings ran 187–230k, four of them over) |
| Routing into surfaces that already exist | 120–165k |
| Schema PR, single file | 140–155k |
| Schema PR, nothing left to discover (`src/` forbidden, columns handed over) | 143–165k (raised 2026-11-18, see reference.md) |
| A new integration on existing machinery | 145–180k |
| **An AUDIT or REPORT over a wide but shallow surface** | **145–215k** (2026-12-20: 164k, 181k, 213k) — the length of the list does not move this |
| A DESIGN file whose every query must be proved on dev | 250–310k (one reading, 309k, 2026-12-20) |
| Wording that must be SEEN ON SCREEN in two languages and chased through other documents | 150–195k |
| Replacing an existing screen | 155–200k |
| Schema PR with code: a view/function rewrite plus a named handful of readers | 190–265k (2026-12-19: 6 of 6 overran 160–185k, then 245k and 265k) |
| Medium (5–15 files, browser checks, both dictionaries) | 170–290k |
| One more kind of held file (migration, route, drain, a disconnected-Drive proof) | 270–330k (2026-12-20: 297k and 323k, both over 230–290k) |
| Reads very widely and edits many call sites | 185–250k |
| **Creates one new surface people submit data through** | **200–270k** |
| Schema PR with code: permissions across many call sites | 230–285k |
| A new surface that also DELETES what it replaces | 260–330k |
| One new surface replicated across N existing forms | the new-surface row + ~15–20k per form |
| Builds an instrument or transport path from nothing | 250–320k |
| Large (rebuilt pages, whole-system read) | 340–460k |
| Harness triage | ~floor + 20k per harness diagnosed · ~7k per restate-or-retire · ~3.6k per guard read |
| A driven card walkthrough | floor + ~6.3k per step; **11k per step only if it must ADJUDICATE disputed rows** |

**THE FLOOR ROW MOVED ON 2026-11-15 AND THE SCALE ROWS BELOW IT DELIBERATELY DID NOT. DO NOT "FINISH THE JOB" BY SHIFTING THEM.** The floor fell about 21k, and three handovers carried the inference that *"every band is therefore carrying about 21k of fat"*. **Nine measured streams disprove it:** of the six read on 2026-11-15, four landed **inside** their bands, one under and one over — **had the table been shifted down by 21k, five of the six would have overrun.** The reason is that **the scale rows were never derived from the floor by arithmetic; they were measured from actuals**, stream by stream, and each actual already contains whatever the floor was on its day. **The floor row and the scale rows are two independent measurements, and correcting one does not imply correcting the other.**

**The questions that move a band, in order:** must it **build an instrument** to measure with (dear)?
how many **live interactions** must it drive (dearest, and it scales with the row count)? must it merely
**read a lot** (cheap — do not widen)? And three more that have each cost a miss:

- **Does the environment hold what the proof needs?** If the stream must stand up the apparatus first,
  that is an instrument at instrument prices.
- **Who can actually run the proof?** A worktree cannot read production, deploy a Worker or touch the Pi.
  A production proof is the planner's time, not the stream's band.
- **An open question whose answer is a TABLE, TRIGGER or FUNCTION bands as the shape PLUS that
  structure.** One it can settle in a sentence bands near the ordinary stream. **Read your own band
  paragraph back: if it names an unknown, the band must contain it.** Naming a risk is not pricing it.

**Discounts and premiums that are real:** a brief handing over the cause, the decision AND the shape of
the fix lands near the floor. A schema half that wrote the app half a **specification** (not just a
column) discounts it to the bottom of its row (**measured 2026-11-21: #1770→#1779 and #1788→#1790 held; #1786→#1789 overran for an unrelated reason, a layer the band never priced — two held, one unrelated**) — and quoting that specification into the brief is the
planner's job. A permissions schema PR carries **+30k of proof**. Asking for real browser verification
adds **~30k** whatever the code shape. *"Modelled on an existing screen"* is not a discount until you
list what that screen does **not** do. Reconciling two sources of truth bands on the harder side.

**A FIGURE WHOSE MODEL OR EFFORT DID NOT MATCH ITS BRIEF IS NOT EVIDENCE ABOUT ESTIMATING, IN EITHER DIRECTION.** Counted in, it reads a quick win as under-priced and can inflate later bands for work that never needed it. Compare the `stream-usage:` comment's `model=`/`effort=` with the `@dials` on its `band=`: if they differ, print "band does not apply", never a variance, and keep it out of every revision. The floor (`tokens − messages`) is still comparable across dials. This is a reading rule, never a limit: a band warns and forecasts, it never gates. Evidence: `reference.md` §4.

**`medium`: band at `low` and state the +25% adjusted figure beside it (same model only).** Never quote a `low` band at a
`medium` stream without saying so — it manufactures a false overrun, which is how a good band gets
corrected into a bad one. **Never raise effort to fix an overrun**; the cure is a tighter brief.
**Recommend, never plan around a dial** — he sets them, and no model finding is drawable from a dial you
recommended. Evidence behind every row: `reference.md`.

## Where the detail went

- **`brief-blocks.md`** — the verbatim blocks every brief carries, to assemble from.
- **`reference.md`** — the incidents each rule came from, the measured band readings, the superseded
  trials (one-go-for-all-nine; NOTE: its "planner starting sessions" entry is SUPERSEDED 2026-12-04 —
  starting them is now his choice, offered every time), the production-handling rules, the
  `.plan-day.md` editing traps, and the fallback usage reading.
- **`CLAUDE.md`** — worktrees, the merge train, migrations, testing, the card rules, the dev sign-in.
- **`git log`** — the 2,176-line edition, if a rule here reads as too thin.
