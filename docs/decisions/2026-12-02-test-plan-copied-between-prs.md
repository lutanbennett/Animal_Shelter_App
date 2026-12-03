# 2026-12-02 — six PRs shared one copied test plan (#tpcpy)

**What happened.** In `0.52.1`, #2004, #2006, #2007, #2009, #2010 and #2015 (a same-day chain of fixes to one SQL file) each
copied the previous PR's plan. The six differ only in the Header's Feature and Branch rows (checked again today: the files
differ by a few lines, not in their bodies). None has a `Result:` line, both signatures still hold placeholders, and all name
`0464_remove_the_two_test_shelters.sql`, which was renumbered to `0465`. Five changes (roles guard, foreign-key order, audit
order, trigger order, key typo) have no plan describing them. The outcome was sound: production reads 1 shelter.

**`check-test-plan.mjs` was right to pass them.** An unfilled sign-off is "still being written" and exits 0
(`2026-11-05-test-plan-pending-and-unfinished.md`). Failing it would turn every in-progress push red again. Its pass/fail logic is
untouched. `test-plan` stays advisory (Lutan, 2026-10-20) and `continue-on-error` stays out.

**What changed (option b of the item).** The checker now prints a *warning, never a failure* when a plan it is judging names a
`NNNN_name.sql` that is not in `supabase/migrations/`. It costs one `existsSync` per name, would have caught all six, and catches
the renumbering. Pinned in `scripts/check-test-plan-states.test.mjs`: the fixture is both complete and unfinished, each exits 0 and
prints the warning, and the 2026-11-05 tests (pending passes, half-written passes, five wrong shapes still fail) all still pass.

**The six existing plans.** Corrected `0464` to `0465` in all six (a fact that was wrong). Did not rewrite five plans after the
fact: a plan written now records nothing. The missing record is recorded here.

**Where the reader at merge time sits.** On a merge-on-green repository it is the stream itself. The checker cannot tell a copy from
a plan mid-flight without failing the latter, so it does not try. Suggested wording for `.claude/skills/plan-day/brief-blocks.md`
(NOT edited here): *"Before `gh pr merge`, open your own plan: `Result:` is set, both signatures are filled, and nothing in it is
copied from another PR. A chain of fixes to one file still gets one plan each."*
