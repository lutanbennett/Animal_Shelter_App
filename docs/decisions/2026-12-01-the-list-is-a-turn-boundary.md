# The plan-day list is a turn boundary, not a paragraph position

**2026-12-01. Asked for by Lutan, in his own words, after it went wrong in front of him.**

## What happened

A planner session set up a batch correctly — three worktrees, three briefs, read back with
`worktree.mjs streams` — and then, **before a single word reached him**, ran all six of step (e)'s
jobs: read three usage comments, cleared three merged worktrees, amended `.plan-day.md`, regenerated
the backlog artifact page and attempted to republish it, and counted the pending release notes. Only
then did it reply, with the list at the top of the text.

He answered:

> *"Why are you doing maintenance and paperwork before giving me my streams, we seem to be
> regressing badly with process both with you not checking status and making assumptions and now
> putting paperwork ahead of giving me streams to work on"*

and, asked whether to fix the rule or get on with the day:

> *"Make the change and then give me the streams"*

## Why the rule as written did not catch it

`SKILL.md`'s step (d) said: **"The list, first in your reply."** The planner satisfied that. The list
*was* first in the reply. He still waited through the lot, because **"first in your reply" constrains
where text sits, not when the reply is sent.** A planner can honour it to the letter and still spend
twenty minutes of tool calls first.

That is the whole defect: **the old wording had no way to be half-satisfied, so it read as safe — but
it was measuring the wrong thing.** It constrained composition when the cost was latency.

This is the fourth time the sequence has been broken by a planner who read it and agreed with it
(`reference.md` §1 records the first three). Each previous fix made the prose more emphatic. **Emphasis
was not the missing ingredient.**

## The change

Step **(d)** now says the list is the **last thing in the turn**: hand it over and stop, not one more
tool call. Step **(e)** now says it belongs to **a later turn** — his next message, or the turn the
app continues you on — and adds that reaching for any of (e) before the list has gone *is already* a
breach of (d).

**Why a turn and not a sentence:** a turn boundary cannot be satisfied halfway. Either the reply has
been sent or it has not, and there is no reading of "end your turn" under which six more tool calls
are compliant. The old rule relied on the planner's judgement about ordering; this one removes the
judgement.

## What was considered and rejected

- **Making the prose more emphatic again.** Tried three times. See above.
- **A check script.** There is nothing to read: the fault is the order of a session's own tool calls,
  which leaves no artifact on disk. A check would have to run inside the session that is already
  getting it wrong.
- **Moving (e) out of the skill entirely**, into a separate "after the list" skill. Rejected as worse:
  the jobs in (e) are real and get dropped when they lose their place in a sequence, and the
  usage-comment read in particular must happen *before* a worktree is cleared
  (`docs/decisions/2026-11-17-usage-comment-check-before-clearing.md`).

## What this does not change

The content of (e) is untouched, the three cheap facts allowed between the sync and (a) are untouched,
and clearing merged worktrees still happens — later, which is where his instruction of 2026-11-11 put
it (*"Can you change the skill instruction to put removing streams after setup of streams please"*).
Nothing about measurement's once-a-day slot changes.

## The length cap — ASKED AND ANSWERED, 2026-12-01

`SKILL.md` carries its own cap: *"If you add to this file, something else comes out."* This adds 13 net
lines and removes nothing, because every candidate for cutting was still load-bearing — cutting one to
balance the ledger would have deleted a working rule to pay for a new one.

**Put to Lutan directly, with the alternative named (cut the `THE ONE RULE` section's 2026-11-08
narrative, the passage this change makes partly redundant). His answer:** *"Yes leave them in place"*.

**So the file is 13 lines longer on purpose, and that is settled. Do not "tidy" it by cutting the
2026-11-08 narrative, and do not treat the cap as unpaid debt.** The cap still applies to the NEXT
addition: it was not lifted, it was spent once, knowingly, on the mechanism that stops the fault above.
A later session adding to this file should ask again rather than citing this.
