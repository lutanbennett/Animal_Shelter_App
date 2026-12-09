# "Run the day": a per-day switch that chains the three batches

**Asked for by Lutan, 2026-12-09.** After a planning day on which he had to say "set up the streams" and
"start the streams" once per batch, he asked: *"If i was to give you 1 command after we plan the day to
get you to automatically setup 9 streams and run them in the batches of 3 can you do that, rather than
me having to tell you to setup streams each time we have a new batch?"* — and then, when it was put to
him as all-or-nothing: *"can we have this as an option in the rule that I can turn on or off … I like
the way we run it now but sometimes I still want to have breaks between the batches to work on other
stuff."*

## What was decided

**A per-day phrase, "run the day", that chains the batches for that day only.** The default of
2026-12-04 — he starts the sessions himself — is unchanged and applies to every day he does not say it.

Asked directly whether it should be a saved setting or a phrase, he chose **per-day phrase**.

## Why per-day and not a saved setting

A saved "on" is how a batch starts up while he is in the middle of something else, which is the thing
he asked to avoid in the same message. The cost is three words each morning; the cost of the other
shape is an interruption he did not choose, on a day he had forgotten the flag was set.

## Why one skill and not two

**He raised splitting it into two skills and it was argued down.** Two copies of the planning rules
drift: a fix lands in one of them and the next chat reads the wrong one. This repository has already
paid for that twice — the stale `.local/gen-backlog.mjs`, which silently dropped the backlog page's
names, tags and filters for weeks because it was gitignored and no diff ever showed it rotting; and
merge-on-green, where the written rule said "wait for his go" while every stream merged itself, until he
was asked and settled it. One skill, one set of rules, one switch.

## What the switch does NOT change

- **A decision that is genuinely his still pauses the chain.** That is his own rule and the switch does
  not override it.
- **Nine is still a target, not a quota**, and the chain never starts a tenth stream.
- **Nothing about the hard sequence**, the bands, the briefs or the merge train.
- **"Start the streams" still means this batch only**, exactly as it always has. Only "run the day" is
  the switch.

## The mechanism, and its three honest limits

What carries the chain is the app's side-sessions event: the planner is continued once every session it
started has ended a turn. That fired every time across nine streams on 2026-12-08/09.

- **A green PR merges at the planner's next wake, not the instant it goes green** — the planner is not
  allowed to poll CI. In practice that was a minute or two.
- **A session that dies without ending a turn wakes nobody.** The mitigation is written into the skill:
  re-read PR state on every wake, and say so if nothing has moved across two consecutive wakes rather
  than looking busy.
- **The mode is recorded in `.plan-day.md`.** A fresh chat resuming mid-day reads that file and nothing
  else; without the line it falls back to the default and the chain stops silently, which is the
  regression shape he has complained about before.

## THE ONE THING THIS DECISION DOES NOT ESTABLISH: whether the auto-start actually fires

**Stated here rather than discovered by the next planner.** Starting a session on a turn that an
automated event began is normally refused. The carve-out in the current harness is a
`<side-sessions-event>` turn following the user's own turn, in this project, for a step he asked to have
in its own session — which is what "run the day" makes every batch after the first.

**It was tried on 2026-11-02 and refused verbatim:** *"Start sessions only on the user's own words to
you here; this turn runs an automated event, another session's message, or the task another session gave
you."* That reading is **dated, not disproved** — it predates the current harness wording, which grants
the exception explicitly — but nothing since has measured it.

**So the first "run the day" is the test, and the skill says what to do when it fails:** say the refusal
in one line, ask for his word, retry the identical call (a recovery that has worked three times out of
three), and record which way it went. **Everything else about the chain works regardless** — the
planner is reliably woken, reads the PRs, nudges a green-but-unmerged stream and sets up the next
batch's worktrees and briefs. If the start is refused, what he types shrinks from two instructions per
batch to one word, which is most of the saving even in the failure case.

## What was not done, and why

**Nothing was removed from `SKILL.md` to pay for the 46 added lines**, although the file's own rule says
something should come out. The one candidate was step 8's note explaining why the list rule is not
restated there — and that note exists to stop a known regression being re-added. Trading it for a length
guideline would have cost more than the length saves.
