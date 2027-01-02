# The blocks every `.brief.md` carries

**Assemble a brief from this file rather than retyping these.** They are verbatim, each earned by a
real failure, and the planner's own notes on why are in `reference.md`. Add your own task half —
the item, the branch, the port, the numbered deliverables, what the stream does not own and who owns
it this batch, and the banding note — between blocks D and E.

**Do not water any of them down**, and do not change `scripts/check-test-plan.mjs` to be more
forgiving instead of carrying block E.

**One more block, not in this file because it is per-batch:** tell each stream to post its
`stream-usage:` comment immediately before `gh pr merge`, as a NUMBERED deliverable rather than a
closing paragraph — copy the header's `band=` into it — `CLAUDE.md`'s merge train has the exact one-line form, and both
`get_usage` and `get_session` need `session_id: "self"`. The comment and the merge are two plain commands: no `cd`, no `$( )`, no chaining (`CLAUDE.md` says why). As prose in a closing paragraph it was
missed by the one stream that reached the merge by a different path; numbered, it has gone 3 of 3.

**And one NUMBERED deliverable for every stream that starts a server or a long run (2026-12-20):** *"Stop only what you started, by its own process id. Never `pkill -f next` or kill every `node.exe`: the other streams' servers run on this PC. Anything long runs as a tracked background command (`run_in_background`), never `nohup … &`, which wakes nobody."* One stream did each.

---

## A. TOP OF THE BRIEF — the finish line

Put this first, before the task. The finish line has to be read before the work, not after it. **For a stream that is two PRs (a schema half then an app half), add one line: this applies TWICE, because merging the schema PR is not finishing.**

```markdown
## WHERE YOUR FINISH LINE IS: an open PR, not working code

**You are not finished when the feature works. You are finished when the PR is open.** Working code
on a pushed branch with no PR is **invisible** — `gh pr list` shows nothing, the planner sees
nothing, and the next person cannot tell it from abandoned scratch.

**This has now happened twice in two days.** On 2026-10-12 a stream built an entire feature — 8
commits, 31 files, 1,414 lines — committed it, pushed it, and ended without opening the PR; it sat
unnoticed overnight and was nearly cleared away as a leftover. Another stream merged its schema PR
and stopped, leaving the half a user can see unbuilt, because its brief drew the line there.

So:

- **Commit and push as you go.** A commit is the only checkpoint that survives a session stopping.
- **AND THE FIRST COMMIT GOES IN THE BRIEF AS A NUMBERED DELIVERABLE, because this block was not
  enough.** On 2026-11-12 a stream made its one correct line of code and stopped with **no commit and
  no PR**; Lutan noticed before the planner did, and asked why it had *"not done much"*. Its brief said
  commit as you go **twice, in two different blocks**. **A block is read once; a numbered deliverable is
  reported on.** So every brief now carries *commit after the first code change* among its numbered
  deliverables, and **the planner writes it there, not only here.**
- **If you must stop before the work is done, stop with words**: say plainly, in your last message,
  what is built, what is not, and what the next session should do. **Never end a turn with a built
  branch and no PR.**
- **If the work is done, open the PR before you report success** — then bind it with the `ccd_pr`
  tools, and treat the CI monitor as a nudge rather than a guarantee (`CLAUDE.md` says why).
- **"The code is written" is not a report of completion.** Say where the PR is.
- **AND A GREEN PR YOU DID NOT MERGE IS THE SAME FAULT ONE STEP LATER.** On 2026-11-07 PR #1356 was
  opened with every check green on its own head and its session ended without merging it; it sat
  `MERGEABLE` and invisible for an hour until the planner found it. **Opening the PR is the finish line;
  merging it on green is still yours** — `CLAUDE.md`, "Every PR merges on green": every PR, no approval
  round-trip, and you do not ask.
```

---

## B. Directly after it — the STOP rule

For a session that has already grown large. **CORRECTED 2026-11-11: this block used to tell such a session NOT to open
the PR, and that was wrong — see the incident note under the block. It now agrees with block A rather than excepting
it: the PR is always opened. What a large session skips is the GATES and the TEST PLAN, not the PR.**

```markdown
## IF YOU ARE TOLD TO STOP, STOP — and do not tidy up from a large session

**"Stop" means stop the work itself, at once.** Do not finish the current unit, do not go back for
rows or files you listed earlier as not done, and do not start anything new. Then:

1. **Commit what you have.** Always. A commit is the only checkpoint that survives.
2. **Say in your last message** what is done, what is not, and what the next session should do.
3. **Then judge the size of this session.** If it has grown large — you have been running a long
   time, or your context is well past halfway — **stop the WORK there.** Do **not** merge
   `origin/main`, do **not** run the gates, and do **not** fill in the test plan.
4. **But DO open the PR, and this is not optional.** One `gh pr create`, with **`[unfinished]` at the
   front of the title** and **your step-2 handover as the body**, listing what is built, what is not,
   and that the gates and test plan are still to run. **Do not merge it.** Say in your last message
   that the PR is open and unfinished, and name it.

**Why you skip the gates and the plan:** every turn re-sends your whole context as input, so the cost
of a turn is the size of the session, not the size of the work. At 800k, writing one short test plan
costs as much as an hour of early work. A session that has already run long is the most expensive
possible place to do bookkeeping. **The planner will finish it from a fresh session for a fraction of
the cost.**

**Why you open the PR anyway, which is the part this block got wrong until 2026-11-11:** a handover
that lives only in a closed session's last message **reaches nobody.** No PR, no notification, no row
in `gh pr list` or `worktree.mjs streams` — **a stream that handed over correctly and one that died
look identical from outside.** `gh pr create` is ONE turn; the gates are five minutes and the test
plan is several expensive turns. **The old wording saved the cheap turn and lost the whole signal.**

**THIS NO LONGER CONTRADICTS THE FINISH-LINE BLOCK ABOVE, AND THAT IS THE POINT OF THE CORRECTION.**
That block says: never end with a built branch and no PR. **This one now says the same thing.** What a
large session is excused is the *bookkeeping* — the merge, the gates, the test plan, the merge-on-green
— never the PR itself. **An open `[unfinished]` PR with your handover in it IS the handover.**
```

**The incident, 2026-11-11, which is the only reason this block changed.** `control-drive-fixtures`
followed the old wording exactly: it committed both commits, wrote a full and accurate handover in its
last message — what it drove, the fault it fixed, the finding it could not fix, a cost note, a list of
what it had not done — and stopped without opening the PR, quoting this block as its reason. **It was
right to stop and it was responsive when nudged.** But nothing outside that session could see any of
it. The branch sat finished and invisible for about an hour; **Lutan asked twice what had happened, and
the planner's first answer to him was wrong** — it read the silence as a stalled process and only found
the truth by reading the session's transcript with `list_events`. **The cheap turn this block saved cost
two interruptions, an hour, and a wrong diagnosis.** Measured against it: one `gh pr create`.

---

## C. Then — what goes to him, and nothing else

Added after three streams in one evening asked for permission they already had. Do not soften this into "use your judgement": what those streams lacked was a written statement that proceeding WAS the careful option.

```markdown
## WHAT GOES TO LUTAN — AND NOTHING ELSE DOES

**You have authority to do everything in this brief. Three things, and only these three, go to him:**

1. **A decision that is genuinely his** — a choice the brief names as his, or one that changes what the
   shelter does rather than how this code works.
2. **A step only he can perform** — his one production deploy command, a press inside the running app,
   a code from his authenticator.
3. **A blocker you have ESTABLISHED and cannot pass** — established by reading or running something,
   not suspected. Say what you tried.

**Everything else: proceed, and report it in your PR body.** Your step-zero result, a design judgement
this brief asked you to settle, an unexpected finding, a deliverable you chose not to do — **all PR-body
material, none of it a question to him.**

**AND A CONDITIONAL PERMISSION DIES WITH ITS CONDITION.** If this brief lets you do something lesser
*because* of a blocker — open the PR partly built, skip a proof — **that permission is void the moment
the blocker clears.** Do not come back and ask whether it still applies. **Re-read the condition; if it
is gone, so is the permission.**
```

---

## D. Then — STEP ZERO

Fill in the greps for THIS stream, and paste what the planner already verified, with its timestamp. Keep the last paragraph: step zero catches the rare already-shipped case, it does not make a stream seek permission.

```markdown
## STEP ZERO, BEFORE ANY CODE: prove this is not already built

Five items were offered as workstreams on 2026-10-21 and **all five were already shipped**, because
the planner trusted the items' prose over the decision files and the commits. Do not repeat it.
Before writing anything:

0. `node scripts/worktree.mjs here --expect <slug>` — if it says WRONG FOLDER, stop, commit nothing, and name the right folder.
1. <the one grep that tests THIS stream's premise>
2. `ls docs/decisions/ | grep -i <subject>` and `git log -S "<a distinctive symbol>" --oneline | head`
3. Read the file the work lands in and confirm with your own eyes that the gap is still there.

**What the planner already verified, so you start from evidence rather than from scratch:** <paste it>

**If your checks show it has already landed, STOP and say so** in your last message, with the commit
or decision file that did it. Do not build it again, and do not open a PR. **That is a successful
outcome for this stream, not a failure.**

**AND IF YOUR CHECKS SHOW THE GAP IS STILL THERE — WHICH IS THE ORDINARY CASE — SAY SO IN ONE LINE AND
CARRY ON. DO NOT STOP, AND DO NOT ASK ANYONE WHETHER TO BUILD.** You were given this work because the
planner believes it needs doing; step zero catches the rare case where it has already shipped, it does
not make you seek permission you already have. **Report your step-zero result in your PR body, not as a
question to Lutan.**
```

---

## E. Before the end — make the test plan pass the checker first

The four traps are the whole value; three of six wasted commits were the two-space one, which no care catches by eye. **The template is the authority** — if this block and `docs/test-plan-template.md` disagree, the template is right and this is stale.

```markdown
## Before you push: make the test plan pass the checker FIRST

**Do it in this order, and do not push between steps 1 and 4:**

1. Commit the code.
2. Fill the test plan in **completely** — every box, the header's
   `Tested at SHA` (`git rev-parse --short HEAD`), the gates, both signature
   lines, `Result:`.
3. Run **`node scripts/check-test-plan.mjs --base origin/main`** — **with the
   flag, because that is how CI runs it and the two invocations DO NOT AGREE.**
   Proven 2026-11-11 on PR #1488: the bare command printed *"the plan is
   complete and correct"* and CI went red on a malformed `n/a:` the bare one had
   walked past. **A green you got without the flag is not the green CI will give
   you.** Then **`node scripts/gates.mjs`**. Run the gates ONCE. Fix what the test-plan check
   prints and re-run that check until clean; after fixing a gate failure, re-run only
   the gate that failed (`npm run lint`, say), not all four. Re-run the full gates only
   after a hand-resolved conflict, a merge that touched your files, or a red CI you are
   fixing (block I; Lutan 2026-12-27, and again 2027-01-01 when this line still said
   "run them again until clean" and contradicted block I in every brief).
4. *Then* commit the plan, push, and open the PR.

**The four traps, each of which has already cost a commit:**

- **The sign-off line needs TWO OR MORE SPACES before `Date:`.**
  `Automated checks by: <name>  Date: <yyyy-mm-dd>` — one space fails, and one
  space looks **identical** on screen to two. Same for `Manual verification by:`.
- **`Result:` must be exactly one of `pass`, `pass with accepted defects`,
  `fail`** — no other wording, and `fail` does not merge.
- **Every box is ticked or marked `n/a: <reason>` with a real reason** (three
  characters minimum). A bare `n/a` fails, and so does an untouched `- [ ]`.
- **`n/a:` and `pending:` lines carry NO date; a name does.** Use
  `pending: <what is outstanding>` when the work is done and a person genuinely
  needs to look — that is a legitimate state, it reports as *awaiting*, and it is
  not a failure.

**THE CI LINE IS NEVER TICKED. LEAVE IT `n/a` AND DO NOT COME BACK TO IT.**
Corrected 2026-10-22: this block told streams to tick it in a follow-up commit,
and **the template changed on 2026-10-20 to forbid exactly that** — so the brief
has been contradicting the checklist it is meant to help pass. Write
`n/a: not yet — the PR does not exist at this commit` and **leave it there.**
The reasoning is on the template line itself: a follow-up commit **invalidates
its own evidence**, because a new HEAD means a new run, so every PR was paying
**two full CI cycles** to transcribe a result GitHub already records permanently
against the commit. **Do not pre-tick it either.**

**What replaces it is a MERGE step, not a checklist line:** before merging, read
the run for your current HEAD (`gh run view <id> --json status,conclusion,headSha`)
and **confirm `headSha` matches**. Merging on an older run's strength merges a
commit whose CI never finished.

**And the general lesson, which is why this correction is worth its space:** a
brief block that quotes a checklist goes stale when the checklist changes, and
nothing tells you. **When you write a brief, the template is the authority** —
if this block and `docs/test-plan-template.md` disagree, the template is right
and this is out of date. Fix it here when you notice.

**A red `test-plan` is always someone's mistake to fix.** It is never noise and
never "nobody has signed yet" — a correct-but-unsigned plan exits 0 by design. So
if it is red, read what it says rather than pushing again to see.
```

---

## F. Beside it — a red `audit` cannot block the merge

He was asked about this five times in five minutes across three streams. Every answer was correct and none of them needed him.

```markdown
## A red `audit` check CANNOT block your merge — do not wait on it, and do not ask about it

`audit` is `continue-on-error: true`. It **cannot fail a CI run and cannot block a merge** —
verified across 30 pull-request runs. If it is the only red on your PR, **there is nothing to wait
for.**

What it asks of you, and all it asks: **read the advisory in the job log**, establish whether the
flaw is reachable in this app, and **write what you concluded in the PR**. Fix it only if the fix
is not worse than the finding.

**If there is NO advisory in the log, the job was inconclusive, not red for a reason.** It has been
seen to hang on the registry for five minutes and be terminated, with no output at all — the same
job passes in ten seconds elsewhere. **Say in the PR that the audit was inconclusive and carry on.**

**Do not ask Lutan about a red `audit`** unless it is red *and* an advisory names something
reachable. He was asked five times in five minutes on 2026-10-22, and the answer was the same
every time.

**Never** change either audit workflow to make the red go away, and **never** run
`npm audit fix --force` — it is free to move a dependency backwards across a major version.
```

---

## G. For any stream that RUNS check scripts — a silent check is a killed check

Omit for a stream that runs nothing. The planner's half: do not ask a stream to run something you have not sized, and name the slow ones. Most check scripts take NO arguments.

```markdown
## Running the checks: a silent check is a killed check, not a broken one

- **Start the dev server first** and confirm it is serving. Eighteen checks were once filed as broken because a
  sweep ran with no server up, and **seven of them had never been broken.**
- **Put a per-check timeout on every run of a `scripts/check-*.mjs`:** `timeout 60 node scripts/check-<name>.mjs`. The limit exists to catch a check that hangs. **If one trips it, re-run it ONCE WITHOUT the limit before filing anything, and file only if it is still wrong:** a slow check is not a defect. Known slow ones: `check-migration-grants.mjs` about **3 minutes** (it replays migrations), `check-public-views.mjs` over 60 seconds. Most take 1–3 seconds.
- **THAT 60 SECONDS IS FOR `scripts/check-*.mjs` ONLY, NEVER FOR `gates.mjs`.** The check scripts take 1–3 seconds; `node scripts/gates.mjs` runs typecheck, lint, test and a full `next build` and takes **about five minutes**. **Run the gates with no timeout, in the background, with output to a file in your scratchpad, and wait for them.** (#1168 timed them out at 60 s and reported "lint/test/build did not finish locally"; a killed gates run proves nothing.)
- **Echo the name BEFORE each check runs**, not after, so a killed command still shows where it got to.
- **Never loop over a list you have not sized**, and never over all of `scripts/check-*.mjs`.
- **Anything you expect to run long goes in the background with its output redirected to a file in your
  scratchpad** — never in the foreground.
- **If a check gives you NO output, establish whether it was killed before concluding it is broken.**
  "No output" is not evidence of a fault.
- **KNOWN ENVIRONMENT FAULT, SECOND NAMED CASE: `next build` can stop after a full compile to show a
  Next.js advisory** (`SecurityFatalError`, "stopped to show the upgrade recommendation"). It fires because an
  agent is driving the build; CI skips it, so CI never shows it. The advisory is not reachable here. Since PR #1671
  `gates.mjs` re-runs **the build gate only**, once, when it exits non-zero **and** printed `SecurityFatalError`,
  and reports the second run's own exit code; a real failure is not retried (a deliberate type error gave
  `build=1`). **What is measured:** #1671 got halt, pass, halt on four builds; three further gates runs on
  2026-11-19 **never halted** (`build=0` x3, 305/63/42 s), so **the retry has never been seen turning a halt into a
  pass** and is **untested**. Do not claim it works; say in your PR if the build gate ends 1. If you meet the halt
  outside `gates.mjs`, re-run `npx next build` once. Do not set `__NEXT_AGENT_UPGRADE`,
  `NEXT_PRIVATE_ALLOWED_UPGRADE_RETRIES` or `experimental.agentUpgrade:false` (each rejected as dishonest), and
  do **not** upgrade Next from the build message. Records: `docs/decisions/2026-11-17-build-halt-gates-retry.md`,
  `docs/decisions/2026-11-19-exit-code-after-success.md`.
- **A NON-ZERO EXIT AFTER COMPLETE OUTPUT MAY BE TEARDOWN NOISE, NOT FAILURE (Windows, Node 24).** If a script
  printed everything it should and then died with exit 127 and `Assertion failed: !(handle->flags &
  UV_HANDLE_CLOSING), file srcwinasync.c`, that is `process.exit()` after a `fetch` with the socket still
  open. Do not file it as a defect on the exit code alone and do not stop trusting exit codes: look for that
  assertion line, compare the output with what success looks like, and report a pass with the crash noted. No
  assertion line, or incomplete output, means the exit code is real. Scripts should end `await exitWith(code)`
  (`scripts/lib/exit.mjs`). Record: `docs/decisions/2026-11-19-exit-code-after-success.md`.
(The first named case, the Google Fonts fetch failure, fails fetching fonts while CI passes.)
```

---

## H. Then — report every deliverable, including the ones you did not do

Mechanism, not hypothesis: it fired on the two batches after it was written.

```markdown
## REPORT EVERY DELIVERABLE, INCLUDING THE ONES YOU DID NOT DO

**A stream once shipped its main task, reported `finished=yes`, and silently dropped two of its four
deliverables** — one of them a decision Lutan had made that morning. Nothing caught it; the planner found
it by grepping `main` a day later. **Your PR body must account for EVERY numbered deliverable in this
brief**, one line each, done or not done and why. A deliverable you skip is a legitimate outcome **said out
loud** and a fault **left silent**.

**AND BEFORE YOU WRITE "done" AGAINST A DELIVERABLE, OPEN THE FILE AND LOOK.** A PR body is a claim about
the repository and it is believed by everything downstream. #1113 reported *"`audit.ts` writes both —
done"*; it was never written, its decision file repeated the claim, and a merged migration's `-- consumer:`
header pointed at a file that did not consume it. **CI, the test plan, the backlog tick and the usage
comment were all green.** Accounting for a deliverable is not the same as checking it landed.

**AND IF A DELIVERABLE'S OUTCOME IS A BACKLOG NOTE, IT IS THE PLANNER'S TO FILE, NOT YOURS.** On
2026-11-02 a stream reported *"Reported, not fixed. Backlog note added"* and nothing had reached
`docs/backlog.md`. **Write the finding into your PR body in full and say "for the planner to file". Do
not claim to have filed it, and do not add items to `docs/backlog.md`** — the only edit to that file that
belongs in your PR is ticking your own item.
**AND YOUR STORY'S TASKS MOVE WITH YOUR WORK.** An open item's state is derived from `docs/backlog-tasks.json`, so when you finish a task, tick it there (`"done": "<date>"`, text unchanged); when you find more to do, add a task with its state and today's `since`. Do this in your PR. CI's `backlog-tasks` check refuses an open item with no open task.
```

---

## I. As a NUMBERED DELIVERABLE — the finishing sequence

Went 6 of 6 against 4 of 10 for three rewordings of the old gates/CI-wait block. What matters is the READ step, not the run.

```markdown
**THE FINISHING SEQUENCE, AS A DELIVERABLE WITH ITS OWN READ STEP.** Run `node scripts/gates.mjs` **in the
background**, output redirected to a file in your scratchpad, and **wait for it** (typecheck, lint, test and a full
`next build`, about five minutes). **Then `cat` that file yourself and paste the four-gate line with its four exit
codes into your PR body.** Do **not** end a turn saying you are waiting to be notified: nothing will notify you. Two
streams did exactly that on 2026-11-02 and sat idle until nudged. Reading the file is the deliverable, not running
the command.

**RUN THE GATES ONCE. AFTER A CLEAN SYNC, DO NOT RUN THEM AGAIN: PUSH AND LET CI CHECK IT.** Lutan, 2026-12-27, after
streams re-ran all four gates up to four times each, about ten minutes a run: *"it's these reruns (sometimes up to 4
reruns) that I'm concerned about"*. Run `gates.mjs` once, on your finished work, before you open the PR. If `main` moves
afterwards and `worktree.mjs sync` merges it **cleanly**, and **none of the files you changed was touched by the
merge**, push and let CI be the check: it runs the same four gates on your new head, and you may only merge once it is
green on that head, so a fault the merge brought in still cannot reach `main`. **Re-run `gates.mjs` locally only if** you
resolved a conflict by hand, the merge changed a file you changed, or CI goes red and you are fixing it. To see what the
merge touched, compare `git diff --name-only HEAD@{1} HEAD` with your own `git diff --name-only origin/main...HEAD`.

**THE FINISH ORDER, AND THE MERGE IS LAST** (stream-flow, 2027-01-02): gates → any **test or UAT deploy** your brief
asks for (`deploy.mjs --env test`, `--plan` first) and its proof → test plan → push (the pre-push hook runs CI's fast
checks, ~6 s) → `gh pr create` → **watch CI: `gh run list --branch <branch> --limit 1 --json databaseId`, then
`gh run watch <id> --exit-status` as a BACKGROUND command (`run_in_background`)**, so its end wakes you instead of the
PR sitting green until nudged → usage comment → merge. Never deploy after merging.
```
