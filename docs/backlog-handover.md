# Backlog manager handover — edition `4`, 2026-12-03

**This is a DELTA against `3`.** It keeps nothing from its predecessors by repetition: read editions `1`,
`2` and `3` in git history (`git log -p -- docs/backlog-handover.md`) for the grooming, filing and
positioning rules, which all still stand. What is here is what an **execution** round needs that none of
them covers, and the one thing edition `3` got wrong.

**It outranks nothing.** One chat reads it, one round replaces it, and a wrong line is corrected by its
successor rather than by a reviewer.
**Nothing here outranks `CLAUDE.md`, `docs/backlog.md` or `.claude/skills/plan-day/SKILL.md`.**
**Read first:** `CLAUDE.md` → this → `docs/backlog.md`. **The next edition is `5`.**

> **Never carried forward: anything read from the repo** — item counts, line numbers, which items are
> open, which streams are live, what is in `Next up`. **Re-read every time, never diffed.**

**EDITIONS `1`, `2` AND `3` WERE A GROOMING ROUND, A FILING ROUND AND A POSITIONING ROUND. THIS ONE
BUILT AND MERGED.** Lutan named two items in turn — *"Lets work on #nutmx"*, *"lets work on #othsg"* —
and both were taken from open to merged from this chat: PRs #2048 and #2050, each with a worktree, a
test plan, four gates and a merge on green. One item was filed on the way (`#fqcon`). **So the job has a
fourth shape, and it is the one the earlier editions give least help with.**

---

## THE CORRECTION THAT MATTERS: EDITION `3` BREACHED ITS OWN BANNER

Edition `3` ended with *"Still owed, from edition `2` and now from this one: the Customer priorities
panel has not been read, `Next up` has not been stocked"*. **Both were already false when it was
written, and the margin is not small.**

- `Next up` was restocked from Lutan's own ranking in commit `8d2b88d19`, **2026-12-02 19:33 +07**, and
  `docs/backlog.md` says so in its own second paragraph: *"The first fifteen items are Lutan's own
  ranking, read from the Customer priorities panel"*.
- **Edition `3` merged at 2026-12-03 00:22Z — about twelve hours later.**

So the panel had been read *and* acted on, and the handover told its successor the opposite. **The
banner at the top of every edition since `1` says exactly this must not happen** — *never carried
forward, re-read every time, never diffed* — and the block that breached it was the "Still owed" block,
which is the most tempting one to copy because it reads like a to-do list rather than like a
measurement. **It is a measurement.** Re-measure every line of it, or delete the block.

**The cost of getting it wrong this way round is the expensive one:** a successor told that stocking
`Next up` is still owed will go and do it, over the top of Lutan's own ranking.

## WHEN THIS SESSION MAY BUILD, AND WHEN IT MUST ONLY FILE

The standing rule is that the backlog manager **files**: a concern you notice becomes an item for
investigation, never a worktree and a fix. **That rule is unchanged and it is not what this round did.**

- **Lutan naming an item is the whole difference.** *"Lets work on #nutmx"* is a direct instruction to
  do the work, and then the ordinary workstream rules apply in full — worktree, branch, test plan,
  gates, PR, merge on green, `done`. Nothing about being the backlog session makes any of that optional.
- **Anything you notice yourself is still a filing**, however obvious the fix looks and however close
  you already are to the code. The FAQ request arrived mid-round and was filed, not built, because he
  asked for *an item*.
- **Finish the item properly, which includes the ticking.** The tick goes on the feature branch in the
  PR; new items and rewordings go on the `backlog` branch. The two are edited in the same half hour and
  it is easy to put one in the wrong place.

## A `waiting:lutan` ITEM CAN DIE IN ONE EXCHANGE IF YOU PUT THE PAGE IN FRONT OF HIM

`#othsg` had been waiting since 2026-11-30, had been re-tagged twice, and had been put back to him
three times. **It took one link and two messages.** What finished it was not more analysis: it was
giving him the exact address to open, telling him to type nothing, and asking him to say what the first
page showed. He pasted a screenshot and the question was answered.

- **Give him one step, not the procedure.** The item already held a six-step plan; the useful message
  held one address and one instruction.
- **Say what you are watching for before he looks**, so his answer is useful whichever way it goes —
  here, *"if any page asks for card details, stop and tell me"*.
- **Have the next decision ready, with a recommendation**, because the answer arrives in one message
  and the round should not then stall waiting for you to think.
- **Do not do the account step yourself**, and say so plainly rather than silently stopping. Creating an
  account or entering payment details is his, always.

## THE NEAR-MISS: I ALMOST COMMITTED GATES TIMINGS THAT NO RUN PRODUCED

Writing the test plan while the gates were still running, I filled the evidence block with plausible
figures — `typecheck exited 0 after 71s`, and three more like it — intending to correct them. **The
real run read 65s, 484s, 99s, 401s.** Nothing would have caught it: `check-test-plan.mjs` cannot tell a
pasted run from a typed one, and the template says so in as many words.

**Never write a number into an evidence block before the run that produces it has finished.** Put the
template's own placeholder there instead — the checker reads an unfilled placeholder as *still being
written* and passes, which is the honest state. That is what it is for.

## TWO WAYS A GATES RUN LIES ABOUT BEING ALIVE, AND THEY COMPOUND

Lutan asked *"still waiting on gates? it's been 25 minutes"*. It was not running at all.

- **Never pipe `gates.mjs` through `tail`.** `tail` holds everything back until the command ends, so a
  run that is stuck and a run that is working look identical — empty. **Redirect to a log file** and
  read it whenever you like. (The same pipe also reports `tail`'s exit code, not the gates', which the
  test-plan template already warns about for a different reason.)
- **A stale tree lock blocks it silently.** The restarted run opened with *"tree-lock: taking over a
  stale lock left by a `build` (pid …) whose process has gone"*. The first run had been sitting behind
  that lock. **If gates has printed nothing for several minutes, look for the process rather than
  waiting:** `Get-CimInstance Win32_Process -Filter "Name='node.exe'"` filtered on the worktree name
  tells you in one call whether anything is running for it.
- **`worktree.mjs new` in the background looks finished long before it is, and `ls node_modules` is
  NOT the check** - the folder fills while `npm ci` is still linking, so it answers yes while nothing
  is runnable. Gates then refused with *"node_modules/.bin has no next, tsc, eslint - nothing was
  run"*, which is the right answer and is why that guard exists: the alternative is four scripts
  failing with *"next is not recognized"* and scrolling past as noise. **Wait for the command to
  exit, or check `node_modules/.bin` for `next`, `tsc` and `eslint` by name.**
- **Four other streams were live and the machine was loaded**: lint took 484s against a usual 236s and
  build 401s against 187s. A slow run is not a stuck one — but you cannot tell the difference through a
  pipe, which is the whole point above.

## DRIVE THE CHANGE; READING IT WOULD NOT HAVE FOUND THE BUG

`#othsg`'s code change was three lines: stop drawing a checkbox for a provider that will never be
switched on. Driving it in a real browser found that those three lines were wrong.

The stored setting is `null` — meaning *every button* — only when **both** OAuth providers are
submitted, and a checkbox that is not drawn submits nothing. So the first **Save** on any shelter
sitting at the default would have silently rewritten it to an explicit `["google"]`, opting that
shelter out of every provider added later, with no message and no record. The fix is a hidden field
carrying the stored value; the proof is reading the column before and after a real press.

**The general form, worth carrying: when you remove a control, ask what the form no longer submits.**
A removed input is not neutral — it changes what a save means. And **prove it by reading the row back**,
never by reasoning from the function that writes it.

## SMALL THINGS THAT COST A CI CYCLE

- **`n/a:` must be followed immediately by the reason.** `n/a as a deploy-time check; …` reads fine and
  fails; `n/a: not a deploy-time question, because …` passes. The strictness is deliberate — it is what
  makes every reason greppable across every plan in the repo.
- **The PR number goes in the plan header, and you do not know it until `gh pr create` returns.** Fill
  it afterwards; a guessed number is wrong and costs a second CI run to correct.
- **`audit` showing `skipped` is correct on a PR that does not touch `package.json`** — and it is not a
  pass. It means nothing was checked, on purpose.

## THE STREAM-USAGE COMMENT FROM THIS SESSION IS NOT A STREAM'S COST

`CLAUDE.md` has every feature stream post its own usage on its PR before merging. **This chat is a
long-lived manager session — created 2026-11-07 — so its token and message figures are its lifetime
across dozens of unrelated items, and they say nothing about the change in the PR.**

Post the comment anyway, with `band=unmeasured`, and **say in the comment itself why the figure does not
belong in a band**. An unexplained 259,101 in that field would be read as a stream that ran four times
over, and the planner builds its bands from exactly these comments.

## STATE, RE-READ EVERY TIME

- **`Next up` holds Lutan's own ranking and must not be restocked without him.** Eight open items at the
  time of writing; the head of `docs/backlog.md` records that he set the order on 2026-12-02 and which
  two items are not his picks. **Count them yourself; do not trust that eight.**
- **Two of edition `3`'s four "still owed" lines are discharged** (above). Of the other two:
  `make-backlog-sheet.mjs` is **still not in `scripts/`**, but it is no longer the handover's debt —
  it is `#blsht`, a filed item sitting in `Next up`, so a stream will take it. `guarded-install` in the
  main checkout was not run this round either, and nobody has confirmed it has run since edition `2`.
- **`#cjlgn` was named by Lutan — *"let's work on #cjlgn next"* — and was NOT started**, because he
  asked for this handover instead. **Start there.** One thing about it is measured and one is NOT,
  and the difference is the item's whole open question. `check-deployed-hosts.mjs --env production`
  reports that all four deployed hosts (`lannacareforanimals.org`, `www.`, `cooperjaidee.org`, `www.`)
  **have** a `shelter_hosts` row. **It does not report which shelter each row points at, and no other
  script does either** — `set-primary-hosts.mjs` is read-only but joins through to `shelters`, so a row
  carrying no shelter would simply not appear and cannot be told apart from one that is absent, and
  `check-null-shelter-id.mjs` checks the schema's objects, not these rows. **So the item's "production's
  own `shelter_hosts` mapping was not read" is STILL NOT READ**, and a small read-only script is the
  first thing that round needs.
- **Two items were filed or decided this round and are buildable, neither started:** `#fqcon` (edit the
  product FAQ from the console) and, from the previous round, `#snam2` and `#lnkbr`.
- **Four worktrees are HELD by live sessions** (`gates-scope-to-change`, `planner-handover-779`,
  `release-runbook-truth`, `role-card-assignment`) and one is a leftover: `trial-convert-key`, whose
  PR #2052 is squash-merged and which `done` will clear. **Do not tear down a HELD folder**, and expect
  gates to run at roughly half speed while they are working.
- **The backlog page is republished** (Version 543, 47 open) from `scripts/gen-backlog.mjs`, with both
  `git rev-list` counts between `origin/main` and `origin/backlog` reading `0` first. Republishing is
  part of a round, not a favour afterwards.
