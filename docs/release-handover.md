# Release handover — after 0.59.1

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-21-0-59-1.md` is what actually happened. **This replaces both `0.59.0`
editions.** The two findings they were written for are **closed**, and saying so is most of what this
edition has to do.

**All figures measured at `origin/main` = `6d3bf5f55`, the deployed SHA.** A dated reading, not a
standing fact: re-run each command before quoting it.

## 1. THE RANGE IS EMPTY, WHICH IS THE OPPOSITE OF THE LAST EDITION'S WARNING

```
git rev-list --count 6d3bf5f55..origin/main
```

**0 at the time of writing**, and `unreleased` holds **0 notes**. `0.59.1` deployed from the tip and
`main` has not moved since. The second `0.59.0` edition existed to warn that 227 commits were already
waiting a day after that cut; the position now is the reverse. **Expect it to change within hours**
once streams resume — measure it, do not trust this line.

## 2. THE TWO FINDINGS THE LAST EDITIONS CARRIED ARE BOTH CLOSED

- **The `0564` replay refusal: confirmed exactly as described, and it cost this release nothing.** The
  incremental apply was unaffected on all three databases — `0564` is long applied, the runner skipped
  it, and all thirteen files went on first time. **It is still armed for a fresh replay** (a rebuilt
  environment, a new shelter's project, a UAT refresh that replays rather than copies), and the pairing
  file is a person's to supply. The runbook's section 5 already states that rule in general terms, so
  it does not need carrying in another handover — **only the fact that it is armed, which is in `0581`'s
  own header.**
- **The Worker deploy step was real and is done.** Three commits had touched `worker/`; the production
  Worker is deployed and both endpoints agree on all three environments.

## 3. THE FINDING WORTH THIS EDITION: AN ANSWER GIVEN ONLY THROUGH A FLAG IS NOT RECORDED

`check-deferred-notes.mjs` raised `emhld-owner-types` and `emhld-timer` as *carried from earlier
releases, unanswered* — **and `0.59.0` had already answered both**, correctly, in its cut plan and its
record. It answered them through `--deferred-reviewed`, which is **a gate on writing, not a record**, so
the answers died with the command and the same two questions came back a release later.

- **Write the durable answer into `docs/deferred-notes-settled.json`** (`settled`, or `waiting` while
  the step is open), not only into the flag. `0.59.1` did that for both, and the check now reports
  *Carried from earlier releases, unanswered: none*.
- The runbook already says this. **It says it in one sentence most of the way down a long section**, and
  two consecutive releases read past it. If a third does, the fix is the script refusing a flag-only
  answer, not another handover paragraph.

## 4. THE VERSION-NUMBER TRAP FIRED, AND THE RUNBOOK HANDLED IT UNCHANGED

His instruction was *"a minor release, no email"*. In his usage *minor* is the middle-number bump, which
in this repository is **exactly the bump that mails** — so the two halves point opposite ways if read
literally.

**The runbook's rule settles it and needs no change: ask about the email, and derive the version and the
flag from that answer.** *No email* is unambiguous, so `major: false` and `0.59.1` followed, and all
fourteen previous releases agree with that shape. **The irreversible direction is sending, and nothing
was sent.**

**What to take from it:** do not put the two words back to him as options, and do not treat the version
number as the thing needing confirmation. One thing is worth saying out loud once, as `0.59.1` did —
this was **25 notes against a previous no-email high of 7**, so if he wants any of it told to anybody,
the next release can carry those notes.

## 5. MAIL WAS EXERCISED ONLY IN THE NEGATIVE, SO ONE CHECK HAS NO NEW READING

Nothing has mailed since `0.59.0` (2026-12-19). The subject-and-sender check — production mail must say
`[Production]`, and the sender must not say *UAT* — therefore has **no new reading**, and the runbook
says to keep glancing at it anyway. Not a regression; a gap in the evidence that closes the moment a
major release follows.

**What WAS proved, and is worth copying:** the absence of mail was asserted rather than assumed, from
four independent places — `majorReleasesSince("0.59.0")` is `[]` at the cut, `--plan`'s *not a mailing
release* line, all three deploys' *so no email*, and **no `release mail for …` line in any of the five
logs.** That last one is the positive absence rather than an inference from a flag.

## 6. THE OLDEST GAPS, EACH RE-TESTED RATHER THAN RE-COPIED

- **The `0.51.0` System status tiles are still unseen on production — TWENTIETH release.**
  `git log --oneline aa093bff6..origin/main -- src/app/admin/status/` returns **0 commits**, and the
  directory does exist (`page.tsx`, `health-tiles.tsx`, `alert-tile.tsx`, `AlertActions.tsx`,
  `CheckNowButton.tsx`), so the empty answer is a real reading and not a wrong path. **This release added
  the waiting graph to that same page**, so there is now more on it that nobody has looked at.
- **The two auth-mail Worker secrets are still absent** (`#nodep` step 2), so the console's "Attach now"
  would still answer *no Cloudflare key* on the Pi. **Still deliberately not folded into a release:**
  step 1 would change the one command he has run for twenty releases into one that also pushes secrets,
  unannounced. His call, with notice.
- **Nothing behind sign-in was checked in `0.58.0`, `0.59.0` or `0.59.1`**, and the three now stack: the
  holding area, payment slips, invoice numbers, What is waiting and resident paging have none of them
  been pressed on production by a person.

## 7. GAPS IN TEST — HE NOW ASKS FOR THESE BY NAME, TWO RELEASES RUNNING

*"take note of gaps in test"* was the third clause of his instruction on **both** `0.59.0` and `0.59.1`.
Treat it as a standing expectation, not a one-off: **count the `pending:` manual lines in the range and
list them in the record by what each waits for.** For `0.59.1` that was **24 plans, 7 of them waiting on
a Thai reader**, and none a failure.

**One reading worth keeping:** a `pending:` that is actually a *blocked* step reads identically to one
that is merely unscheduled. `tax-and-currency`'s Australia pass was refused permission to edit
`test-shelter-2`'s region row — that is `#regst.t10`, not a wait. **Read the reason, not the state.**

## 8. WHAT IS STILL SETTLED — DO NOT RE-DERIVE IT

- `test-plan` is **advisory, permanently**; `audit` showing `skipped` on a PR with no `package.json`
  change **is not a pass**; every PR merges on green **on your own head commit**; a red check is never
  merged past.
- **The `cooperjaidee.org` purge needs no hand step** — `0.59.1` is the third consecutive exit 0 after
  `0.54.1` and `0.54.2`. The runbook's caveat was already superseded; this is one more confirmation.
- **`main` holding still through a whole release is the cheap outcome, not evidence of anything.** Sixth
  release running. `0.59.1` read the code-identity diff rather than inheriting the conclusion, and it
  was empty of *everything* rather than merely of the allow-listed build inputs — **but read it, do not
  inherit this line either.**
