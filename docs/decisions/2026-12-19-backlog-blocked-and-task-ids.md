# Backlog: blocked is a derived badge, and the terminal prints task ids (#wblkd, #bwpos)

- `backlog-waiting.mjs` printed each task's position among open tasks (`#acctm.2`); it now prints the task's own id (`#acctm.t3`), as the page already did. A sweep of `scripts/` found no other reader numbering by position (`check-backlog-waiting.mjs`'s `r.n` counts proofs, unrelated).
- `--who X` now prints "yours now" and "yours once #<blocker> lands". Blocked is computed by `isBlocked()` in `scripts/lib/backlog-tasks.mjs`: a task is blocked only while what it names is still open. It is not a tenth state.
- The page gains a second chip, `blocked`, beside the state chip on an item whose first open task is blocked, a `data-blocked` attribute and a `blocked` filter button. The state chip is kept, so the page still says whose work it is.
- Not done: the lutan filter does not hide blocked rows by default (the badge and its own filter were built; the default-exclude with a hidden count is left as it was a refinement).
