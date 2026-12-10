# A session checks its own folder: fix (a), not (b)

2026-12-10, `#bfmis`. No migration.

## The fault
2026-12-09: a session titled *Supplier locations app* opened on `Animal_Shelter_supplier-locations-schema`
(previous batch, PR already merged) and read a brief for shipped work. Step zero caught it; it cost a turn and
fifteen minutes.

## Priced
- **(a) compare the brief with the folder, in `worktree.mjs`.** One small command, offline, no deletion, nothing
  that makes Lutan wait. Weakness: a stale folder's brief usually agrees with its own folder (that was the
  incident: slug and folder both said "schema"), so slug-vs-folder alone would NOT have fired. The signals that
  would: the session's *intended* slug (its title) vs the folder, and the stream being already merged.
- **(b) clear merged worktrees before the next batch.** Removes the wrong folder entirely, but is exactly the
  step Lutan's 2026-11-11 instruction moved to AFTER the list, because he was kept waiting while `node_modules`
  was deleted. It does not survive that constraint. (It held on 2026-12-10 by accident; that is one data point.)

## Implemented: (a), widened
`node scripts/worktree.mjs here [--expect <slug>]` reports WRONG FOLDER (exit 1) when: the brief's `slug=` differs
from the folder or branch; no brief; the branch is not `claude/*`; `--expect` differs from the folder; or the
stream's PR is already merged. `streams` also notes a brief whose slug does not match its folder.
Proven by triggering it: `--expect supplier-locations-app` here, and a brief edited to another slug, both exit 1
with the message; the true case prints OK.
Plan-day should put `here --expect <slug>` in the brief's step zero (brief-blocks.md block D updated).
