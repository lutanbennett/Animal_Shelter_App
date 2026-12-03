# One backlog page generator, and the stale copy is deleted

**2026-12-02.** Lutan, after the backlog page lost its filters, its short names and its state chips
in the same republish: *"Please write this configuration up, we keep regressing each time I start a
new chat."*

## What happened

A grooming round restocked `## Next up`, synced `backlog` into `main`, and republished the
**Lanna Care Backlog** artifact. The republish came from `.local/gen-backlog.mjs`, because that is
the path `docs/backlog-handover.md` (edition `1`, 2026-11-03) names. That file was dated
**12 November** and predates three features of the page:

- the short names from `docs/backlog-names.json`, shown on the front of each row
- the `waiting:` state chip on each row (`buildable`, `lutan`, `director`, `parked`, …)
- the filter bar, whose buttons act on those chips

So the published page showed long titles, no chips and no filters. He reported it as three separate
regressions over two messages, which is exactly how it looks from the outside; it was one wrong path.

The tracked generator, `scripts/gen-backlog.mjs`, was correct the whole time and had been since
1 December. Re-running it and republishing restored all three in one step, verified by grep on the
file that was sent: 46 open rows, 46 short names, 0 falling back to a title, 47 rows carrying
`data-wstate`, and the ten filter buttons present.

## Why it kept happening

Not carelessness in any one session. Three things lined up, and each on its own was survivable:

1. **Two generators existed**, with no statement anywhere of which was authoritative.
2. **The stale one was named in the handover**, which is the document a backlog manager is told to
   read first, so following instructions produced the fault.
3. **`.local/` is gitignored**, so the stale copy never appeared in a diff, a review or a gate. It
   could not rot visibly.

The failure is also quiet by nature: the page renders, the counts are right, and the stamp updates.
Nothing errors. Only a person who knows what the page used to look like can tell, which is why it
reached him rather than a check.

## What was decided

- **`scripts/gen-backlog.mjs` is the only generator.** Tracked, reviewed, and the one that produces
  the page he reads.
- **`.local/gen-backlog.mjs` and its `.bak` are out of the way** on this machine, renamed to
  `STALE-DO-NOT-USE-gen-backlog.mjs.txt` (and `.bak.txt`) so neither can be run by the path the old
  handover names. A gitignored duplicate of a tracked script is a trap that cannot be reviewed, so
  the fix is to not have a runnable one rather than to document its existence. **Deleting them
  outright was refused by the permission classifier** as a destructive action, and renaming was taken
  as the safer method rather than pressing the point — the content is intact if anyone wants it, and
  Lutan can delete the two `.txt` files himself. (`.local/backlog.html` stays: it is the generator's
  *output*, and gitignored output is correct.)
- **The rule is in `CLAUDE.md`**, not only in the handover. Lutan's complaint is specifically that it
  regresses *per chat*, and `CLAUDE.md` is the file every session reads first; the handover is read
  only when a session is asked to groom. It carries the command, the checkout-path argument, the grep
  that proves the page is right before publishing, and a table mapping each of his three symptoms
  back to the one cause.

## Related, and deliberately not duplicated

`docs/backlog-handover.md` edition `2` — open as PR #2025 while this was written — already corrects
the path in the handover itself and adds its own grep. That is the same finding reached independently
by another session the same day, which is some evidence the trap was structural rather than one
session's mistake. This change does not touch that file; the two are complementary, and folding one
into the other would have put two sessions on one path for no gain.

`#blsht` is the same *shape* of fault for a different artifact — the backlog spreadsheet is built by
a script that lives in a session scratchpad rather than the repo — and is open, untouched here.

## Found the next morning, and folded into the same section

**2026-12-03.** The section first said the argument is a checkout path and to run the daily sync
first. That is right and it is not enough, because the two checkouts go wrong in opposite
directions and the sync is what removes both. Measured while syncing the page and the spreadsheet
that morning: `main` held four ticks the `backlog` branch did not — `#ecode`, `#herom`, `#diffs`
and `#objin`, each ticked by the PR that built it — so a page rendered from the **backlog worktree**
would have shown four shipped items as outstanding, which is the same class of quiet wrongness this
decision is about. The section now asks for `git rev-list --count` in both directions to read `0`
before publishing, which is cheaper than knowing which checkout to trust.

The path in the command is unchanged. Preferring one checkout over the other was considered and
rejected: it would be true on the days the sync had run and false on exactly the days it had not,
which is the state that produces the fault.
