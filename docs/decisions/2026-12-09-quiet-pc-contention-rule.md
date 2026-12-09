# While the model runs on the development PC, a model run and a build do not overlap (#aiqpc)

## The rule, in Lutan's words (2026-12-08)

> *"A lesson here for streams that require AI testing, they should be done outside of normal batch work when
> the PC is quiet."*

And minutes later, correcting its scope:

> *"If it's on another device it's fine but this PC is trying to do builds in parallel with AI testing and it
> struggles to do both."*

It is a **contention** rule, not a ban on planning AI work.

## When it expires

By itself, when the model runs on another device. Every statement of it carries the condition *"while the model
runs on the development PC"*, so nothing has to be removed for it to stop applying.

## How such a stream is planned

The dividing question is **"is the measurement the deliverable?"**, not "does it touch a model?".

- **Yes:** a quiet slot of its own, outside the three. The figures are what is being bought, and a contended run
  is a discarded one.
- **No, it only tries a model briefly:** planned in the batch, with that step deferred until the siblings'
  builds are done. Minutes of model time do not justify a whole slot.

## Where it lives

`CLAUDE.md` (beside "Measuring the public site"), `.claude/skills/plan-day/SKILL.md` step 5 rule 9, and the
evidence in that skill's `reference.md` section 8. A planner reads those, not the backlog.
