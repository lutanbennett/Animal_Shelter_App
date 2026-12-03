# Backlog manager handover — edition `3`, 2026-12-03

**This is a DELTA against `2`.** It keeps nothing from its predecessors by repetition: read editions `1`
and `2` in git history (`git log -p -- docs/backlog-handover.md`) for the grooming rules and the filing
rules, which all still stand. What is here is what a **positioning** round needs that neither of them
covers, and the four claims this one got wrong.

**It outranks nothing.** One chat reads it, one round replaces it, and a wrong line is corrected by its
successor rather than by a reviewer.
**Nothing here outranks `CLAUDE.md`, `docs/backlog.md` or `.claude/skills/plan-day/SKILL.md`.**
**Read first:** `CLAUDE.md` → this → `docs/backlog.md`. **The next edition is `4`.**

> **Never carried forward: anything read from the repo** — item counts, line numbers, which items are
> open, which streams are live, what is in `Next up`. **Re-read every time, never diffed.**

**EDITIONS `1` AND `2` WERE A GROOMING ROUND AND A FILING ROUND. THIS ONE WAS A POSITIONING ROUND**, and
it is a third shape of the job. Lutan pasted a competitor's address — *"this is the competitions
website"* — and then, over an evening, volunteered differentiators one message at a time: the shelter's
own website, the QR and RFID tags, the clinical depth, a slogan, the business model, and finally the 3D
printed kennel tags he already makes. **The output was not new items. It was WORDS FOR THE PRODUCT SITE,
measured and recorded on items that already existed.** `Next up` was not touched and nothing was
groomed, **so that obligation is still owed for a third edition running.**

---

## THE ONE CORRECTION THAT MATTERS: NEVER WRITE THAT A COMPETITOR LACKS SOMETHING

**Four of my claims about the competitor were wrong, and every one was made the same way:** I read six
of their marketing pages, noticed a thing they never mentioned, and wrote it down as a thing they do not
do. Then Lutan pasted their FAQ and it said, in their own words, that they **publish a price**, they
**answer data export**, they **have an API**, and they **claim configurable permissions** — which was
the fourth claim, and it weakened one of our own differentiators rather than a minor detail.

- **A marketing page is written to sell, not to enumerate.** Silence on a page is evidence about the
  page, never about the product. **"Not mentioned on the six pages I read" is the strongest honest
  form**, and it is weak enough that you will want to go and find their FAQ before relying on it.
- **Write what WE GIVE.** Every line that survived the correction was of that shape, and it needed no
  claim about them at all. The comparison a reader makes for themselves is the one that holds up.
- **Correct it IN PLACE, not only at the tail.** I appended a corrected block and also went back and
  rewrote the three passages it falsified. Appending alone would have left a skim-reader with the wrong
  sentence — the same trap as a `SUPERSEDED` marker at an item's head.
- **The one claim I will not make again on any evidence: medical depth.** They have a practising shelter
  vet on staff and we do not. Our clinical story is *nothing here is a list we picked for you* — the
  shelter's own ingredients, its own blood panels — which is a claim about **flexibility**, provable
  from our own code, and it does not need theirs to be shallow.

**A FETCH REFUSAL IS NOT A ROUTE TO FIND.** Their FAQ was refused to a subagent's `WebFetch` and then to
the browser pane. I stopped after the second and said so, and he pasted the page. Edition `2` already
says a refusal is reported rather than routed around; this is a second instance **because the second
attempt used a different tool, which is exactly what routing around looks like from the inside.** Two
tools is the limit, and the honest sentence is cheap.

## DO NOT QUOTE A FIGURE ABOUT YOURSELF FROM MEMORY

I told him this session was at 90–95% of its context. It was at **37%**. The figure had been true before
the window was compacted, and I repeated it instead of reading it.

- **`mcp__ccd_session_mgmt__get_usage` and `get_session` with `session_id: "self"`** settle it in one
  round. Both require the field.
- **He asked the right follow-up — *"I only started the session around 10 rounds ago"* — and the answer
  was that he had not.** This chat was created **2026-11-07**. A long-lived manager session fills from
  its **age**, not from the evening's rounds, and it is worth saying so plainly rather than letting a
  figure imply the round was expensive.
- *Measure the system, not the paperwork* **includes when the system is you.**

## WHAT HE VOLUNTEERS MAY ALREADY BE BUILT — IN HARDWARE AS WELL AS IN CODE

Edition `2`'s rule is to read the code before filing a request as work. **The same holds for the things
that are not code.** Twice in one evening:

- I offered a human-readable name on the kennel tags as a cheap win. **He had already printed it** — the
  enclosure's name in black script above a rule, on tags in daily use.
- I estimated the printed code area at 55–60mm **from a photograph taken at an angle**. He measured it:
  **65mm**. Every figure I had derived from the estimate was wrong by a quarter, and they were figures
  about whether a short code is worth printing.

**A physical thing is measured by the person holding it.** Ask for the number; it costs him one line and
it costs a successor nothing to trust. **And an estimate must be labelled as one in the item**, because
the next session cannot tell a measured 65 from a guessed 57 once both are prose.

## RECORD A REVERSAL IN THE ITEM, NOT JUST THE CONCLUSION

I told him one of the three positions was weak. His next message — diets, medication, blood-work
schedules, procedure tracking — showed it was the **same pattern as the card system**: nothing in this
product is a fixed list somebody else chose. The position was not weak, it was described too narrowly,
and I said so.

**The item now carries the reversal and the reason, not just the better reading.** A conclusion with its
history removed invites the next session to re-derive the discarded one — and this one had been written
down for an hour, which is long enough for someone to have built on it.

## STATE, RE-READ EVERY TIME

- **THE `backlog` BRANCH IS BEHIND `main` ON TICKS, AND IT WILL CATCH YOU.** Four items shipped
  overnight and are ticked on `main` while the backlog worktree still reads them **open**. **Fast-forward
  before you read or file anything** (`git -C ../Animal_Shelter_Backlog merge --ff-only main`, the
  planner's daily step), or you will groom, re-file or re-measure finished work. Re-read the count every
  time: the number stale today is not the number stale tomorrow.
- **Filing works, and fast.** Several of this round's and the previous round's items were built and
  merged within hours of being filed, including the product site's hero and differentiator rows, the
  short enclosure code, the blank product photograph, the contrast gate's blind spot, and the dead
  card-tap check, which was revived rather than deleted. **Check `main` for a tick before you touch any
  item you recognise as your own.**
- **ONE branch is pushed with no pull request:** `claude/backlog-page-build`, one commit, no test plan.
  It is somebody else's workstream — **say so rather than adopting it**, and do not `done` the folder.
  **A SQUASH MERGE LEAVES ITS BRANCH LOOKING UNMERGED, AND I WROTE THAT DOWN AS A FAULT BEFORE CHECKING.**
  `git merge-base --is-ancestor` said three other branches still carried unmerged commits; every one had
  shipped as a squashed pull request, so none of their commits is an ancestor of `main` and the count
  ahead means nothing. **Ancestry is the wrong instrument. `gh pr list --state all --search
  "head:<branch>"` is the right one**, and the content read out of `origin/main` is the confirmation. I
  had this edition asserting two orphan branches; it is one.
- **Merged leftovers are waiting for `/clean-streams`.** Several `Animal_Shelter_*` folders have nothing
  beyond `main`. Edition `2`'s reserved worktree, `product-feature-bands`, **is one of them now** — a
  session was opened on it and its work shipped, so that "do not `done` it" has expired.
- **Still owed, from edition `2` and now from this one:** the Customer priorities panel has not been
  read, `Next up` has not been stocked, and **`make-backlog-sheet.mjs` is still not in the repo**, so a
  successor still starts without the spreadsheet or its hand-written descriptions.
- **`guarded-install` in the main checkout was not run this round either.** Edition `2` reported it
  refused while a build held the folder; nobody has confirmed it has run since.
