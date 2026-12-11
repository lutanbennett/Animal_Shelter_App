# A named check lists supplier names, and reports look-alikes rather than acting on them

**2026-12-11.** After the production suppliers load (`#bbase`) created 63 suppliers and 11 branches,
`bill-tables-counts` reported **74** supplier rows in all — eleven more than the load accounts for.
Lutan asked for the list of the rows that predate it, *"as we may have ended up with duplicates"*.

**There was no way to answer.** Both existing bill/supplier checks return counts only, and an ad-hoc
production query is refused on purpose. `#bbase`'s own counts task had already written the remedy
down — *"add one named check to `scripts/lib/readonly-checks.mjs` … so this item can be measured
rather than argued"* — so this is that, widened by one column from counts to names.

## What it answers

`node scripts/check-production.mjs supplier-names`: every supplier row, when it was created, how many
branches it has, whether it is archived, and **which live names normalise to the same thing** once
case, spacing and punctuation are ignored.

`created_at` is what makes the question answerable at all: "predates the load" is a timestamp
comparison, not a guess from the spelling.

## Three choices worth recording

**Names are printed at run time, never stored in the repo.** The repository is public. The check's
source contains no supplier, no amount and no address — only the SQL that fetches names — and its
output lives in whoever ran it's terminal. That is the same line every other check holds, and it is
why the `asks:` line says *names and dates only: no address, phone or spend*.

**It reports look-alikes; it does not merge them.** Two rows that normalise alike may be a genuine
duplicate or two real shops whose names differ only by punctuation. The check has no way to tell, and
a check that archived a row on that evidence would eventually archive a real supplier. So it names
the pair and stops — the same division of labour as `fault-maintenance-delete`, which guards a
decision rather than taking one.

**The duplicate test excludes archived rows but the listing does not.** An archived row is already
out of the pickers, so pairing it with a live one would be noise; but it still appears in the list,
marked, because "where did this row go?" is a question the list should answer.

## One thing this exposed, and it is the safety property working

**A worktree cannot run any `--env production` read**, because `worktree.mjs` deliberately does not
copy `.env.deploy.production`. So this check was written in a worktree and the production answer had
to come from the main checkout after merge. That ordering is correct and should not be "fixed" by
copying production credentials into a feature worktree.
