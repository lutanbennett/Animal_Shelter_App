# Backlog manager handover — edition `8`, 2026-12-19

**This is a DELTA against `7`.** It repeats nothing from its predecessors: read editions `1`–`7` in git
history (`git log -p -- docs/backlog-handover.md`) for the grooming, filing, positioning and building
rules, for `5`'s lesson on overclaiming, `6`'s on not measuring at all and `7`'s on an item being a
reference rather than a notebook. They all still stand.

**It outranks nothing.** One chat reads it, one round replaces it, and a wrong line is corrected by its
successor rather than by a reviewer.
**Nothing here outranks `CLAUDE.md`, `docs/backlog.md` or `.claude/skills/plan-day/SKILL.md`.**
**Read first:** `CLAUDE.md` → this → `docs/backlog.md`. **The next edition is `9`.**

> **Never carried forward: anything read from the repo** — item counts, line numbers, which items are
> open, who holds what. **Re-read every time, never diffed.** Item ids below are pointers to read, never
> claims about their state.

**Edition `7` was written after a round in which Lutan said he was double-checking every piece of work.
This round was the opposite in tone, and the difference is worth naming: nearly everything in it was
work he asked for directly, in his own words, and the one thing done unasked — a decision file — was
asked for first.** Edition `7`'s narrower remit holds and should not be loosened.

---

## THE BIGGEST LESSON: A `waiting:lutan` TASK IS OFTEN NOT A WAIT

`#vmail` t8 — repoint two Cloudflare Email Routing rules from the test Worker to production — had sat
as his since **2026-12-16**. On 2026-12-19 he asked about the item, was told what was left, said *"Yes
walk me through it"*, and it was **done and proven within minutes**: he emailed a PDF to `bills@` and it
appeared in the production Bills inbox. The item closed the same hour, its own Proof line met word for
word.

**Nothing was blocking it except nobody having walked him through it.** The task was correctly tagged
his hands — it is a dashboard change on his account — but *his hands* and *waiting* are not the same
thing.

**So, when a `lutan` task comes up in conversation:** do not report it as a wait. Read the system, work
out the exact screens and the exact names, offer to walk him through it, and give the steps in order
with a test at the end that would catch a silent failure. `CLAUDE.md`'s rule against showing commands
early is about *premature* instructions, not about this: at the moment he says yes, give him everything.

Two details that made it work and are worth copying: **the steps named the current wrong value** (*"it
should currently say `lanna-animal-care-test`"*), so he could confirm the diagnosis before changing
anything; and **the last step was a test with a stated failure mode** (*"if you get a bounce, change both
rules back and tell me"*), so a wrong inference could not quietly lose a vet's invoice.

## MEASURE THE RIGHT MACHINE — "I CHECKED" IS NOT "I CHECKED THE ONE THAT MATTERS"

He said he had put the R2 backup keys in `.env.deploy.production` *"yesterday"*. The Pi's copy of that
file had none, so he was told the work was outstanding. **He was right and the reading was right — of
the wrong machine.** There are two copies of that file: one in the main checkout, one on the Pi, and
**only the Pi's drives the nightly job**.

The generalisation, because this will recur: *"measure the system, not the paperwork"* is not finished
when you have measured *a* system. **Name the host in the sentence.** The useful habit that came out of
it was to prefer the system's own report over any file: the Pi's backup log said
`BACKUP_R2_* is not set` in its own words, which settles it for that machine in a way no file inspection
can.

When he contradicts a measurement, **the first move is to ask what he measured, not to re-assert.**

## RECORD HIS CORRECTIONS IN PLACE, AND STRIKE WHAT THEY DISPROVE

He corrected three things mid-round, each within a minute of the first report:

| First told | Corrected to |
|---|---|
| *"navigation to residents does not respond"* | *"It actually worked but was very slow"* |
| the residents page is fine on iPad and PC | *"even on iPad and pc the page is slow to load"* |
| (of the `.2` bills) one bill covering two animals | two invoices on one line, *"our agreed path forward"* |

**Each correction moved where a stream would look.** The second is the clearest: the first reading had
been written into `#rsslo` as *"a share of this is render time on a slower device"*, which would have
sent somebody chasing the phone instead of the query.

**So: do not quietly edit the wrong passage out.** Replace it with the correction *and say the old
reading was wrong*, in the item, naming the dead end it would have caused. A stream that meets only the
corrected text cannot tell whether the device angle was considered and dismissed or never thought of.

And write the original symptom down beside the correction: `#rsslo` says in capitals that *"the nav
does not respond"* is the symptom and **nobody is to hunt a dead link**. A page slow enough that a tap
seems to do nothing is a normal way for this to present on a phone.

## WHEN HE RAISES A CONSEQUENCE, GO AND CHECK IT, THE SAME MINUTE

On the residents pagination he asked: *"if I have all filters off the export should give me all residents
not just the page"*. Thirty seconds in the code confirmed it: `src/app/residents/export/route.ts` calls
**the same `listQuery`** the page calls, so a limit added there would cap the download **with no error
and no warning**.

That is now a hard constraint on the task, with a test demanded rather than an inspection. **He is good
at spotting the silent failure**, and the pattern is consistent: of the three places that assume the
whole list is in hand, he went straight to the one where being wrong is invisible and permanent.

## A DECISION THAT CLOSES AN ITEM NEEDS A HOME THAT IS READ

He ruled that the file browser is *"purely navigation and read only"*, which closed `#fbrow`. The rule
was written into the closed item **and**, with his agreement, into `docs/decisions/` — because **nobody
reads a closed backlog item**, and the risk here is not somebody deciding to add drag and drop. It is
somebody getting it **by default** from a component library, in a one-line change that looks like
polish.

**The test for whether a closing decision needs a decision file:** does it constrain work that has not
started yet? Then the closed item is the wrong home.

## WHEN HE CALLS SOMETHING OFF, PARK IT WITH HIS WORDS AND STOP

`#pgiph` (no artifact opens on his iPhone) was diagnosed to the end this round — supported iOS version,
same refusal in Safari and Chrome, and `github.com` rendering perfectly on the same phone, which proves
the viewer's check is over-strict rather than the browser incapable. Then: *"Let's not keep pushing this
one, my pc and my iPad both work, it's just a nuisance and not worth extra effort."*

The task was set `parked` **with that sentence in it** and an explicit list of what must not be tried
again. **Do not re-raise it, and do not re-run any of the probes** — the evidence is gathered and
written down, so sending it to Anthropic later is a five-minute job rather than a fresh investigation.

## SMALL THINGS THAT COST TIME THIS ROUND

- **The artifact can be updated by another session while you work.** A publish was refused with a 409
  naming a live version nobody here had made. **Always `get_artifact` first, and on a conflict re-read
  the live version before replacing it** rather than retrying with your old base.
- **Do not post the `stream-usage` PR comment from this session.** It is for sizing feature streams; a
  backlog manager's cumulative figure would tell the planner something false about what a stream costs.
- **The commit-msg hook wants the id written with its hash.** `fbrow` was refused; `#fbrow` passed.
- **A docs-only PR skips all four gates by design**, and `gates.mjs` says so in its output. Paste that
  output into the test plan and write the gates line `n/a` with the reason — do not tick it.
- **`git show <rev>:<path>` still lies about dotted paths in this shell**, as `CLAUDE.md` says. Nothing
  new, but it was met again.
